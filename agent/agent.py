"""
LiveKit Voice Tutor Agent — FIXED VERSION.

CRITICAL BUGS FIXED (compared to the version that wasn't responding):
  1. session.generate_reply() was NOT awaited — coroutine created but never
     executed, so the greeting never played AND entrypoint returned immediately,
     causing the worker to think the job was done.
  2. No mechanism to keep entrypoint alive — after generate_reply (which wasn't
     awaited anyway), the function returned and the worker ended the job.
  3. Participant metadata read after a blind 1s sleep — fragile, failed silently.
     Now polls for up to 10s with proper logging.
  4. No error handling — any exception silently killed the agent.
"""
import os
import json
import asyncio
import logging
import sys

from dotenv import load_dotenv
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.agents.voice import Agent, AgentSession
from livekit.plugins import google

load_dotenv()

log = logging.getLogger("voice-tutor")
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


# ─── Language-specific greeting templates ──────────────────────────────────

_GREETING_TEMPLATES: dict[str, str] = {
    "French": (
        "Greet the learner warmly in French. Say something like "
        "'Bonjour ! Je suis ton tuteur de français. Qu'est-ce que tu aimerais pratiquer aujourd'hui ?' "
        "Keep it to 1-2 short sentences."
    ),
    "Spanish": (
        "Saluda al estudiante cálidamente en español. Di algo como "
        "'¡Hola! Soy tu tutor de español. ¿Qué te gustaría practicar hoy?' "
        "Máximo 1-2 oraciones cortas."
    ),
    "German": (
        "Begrüße den Lernenden herzlich auf Deutsch. Sag etwas wie "
        "'Hallo! Ich bin dein Deutsch-Tutor. Was möchtest du heute üben?' "
        "Maximal 1-2 kurze Sätze."
    ),
    "English": (
        "Greet the learner warmly. Say something like "
        "'Hello! I'm your English tutor. What would you like to practice today?' "
        "Keep it to 1-2 short sentences."
    ),
    "Italian": (
        "Saluta lo studente calorosamente in italiano. Di qualcosa come "
        "'Ciao! Sono il tuo tutor di italiano. Cosa vorresti praticare oggi?' "
        "Massimo 1-2 frasi brevi."
    ),
    "Portuguese": (
        "Cumprimente o aluno calorosamente em português. Diga algo como "
        "'Olá! Sou seu tutor de português. O que gostaria de praticar hoje?' "
        "Máximo 1-2 frases curtas."
    ),
    "Japanese": (
        "学習者に日本語で温かく挨拶してください。例えば "
        "'こんにちは！日本語のチューターです。今日は何を練習したいですか？' "
        "1〜2文の短い文にしてください。"
    ),
    "Chinese": (
        "用中文热情地问候学习者。说类似 "
        "'你好！我是你的中文老师。你今天想练习什么？' "
        "保持1-2个短句。"
    ),
    "Korean": (
        "학습자에게 한국어로 따뜻하게 인사하세요. 예를 들어 "
        "'안녕하세요! 한국어 튜터입니다. 오늘 무엇을 연습하고 싶으신가요?' "
        "1-2개의 짧은 문장으로 하세요."
    ),
    "Russian": (
        "Поприветствуйте учащегося тепло на русском. Скажите что-то вроде "
        "'Здравствуйте! Я ваш преподаватель русского. Что бы вы хотели потренировать сегодня?' "
        "Не более 1-2 коротких предложений."
    ),
    "Arabic": (
        "حيّ المتعلم بحرارة بالعربية. قل شيئاً مثل "
        "'مرحباً! أنا معلمك للغة العربية. ماذا تود أن تتدرب عليه اليوم؟' "
        "جملتان قصيرتان كحد أقصى."
    ),
}


def _get_greeting_instructions(target_lang: str) -> str:
    return _GREETING_TEMPLATES.get(
        target_lang,
        f"Greet the learner warmly in {target_lang}. Introduce yourself briefly. "
        f"Ask what they'd like to practice today. Keep it to 1-2 short sentences.",
    )


# ─── Main entrypoint ────────────────────────────────────────────────────────

async def entrypoint(ctx: JobContext):
    log.info("=== Agent job received ===")

    # 1. Connect to the room
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    log.info(f"Connected to room: {ctx.room.name}")

    # 2. Build instructions — try to read from participant metadata
    target_lang = "French"
    context = "General conversation"

    # Poll for the USER participant (up to 3 seconds), ignoring other agents
    participant = None
    for attempt in range(15):
        # Filter for actual users, ignoring LiveKit Cloud Sandbox agents
        users = [p for p in ctx.room.remote_participants.values() if p.identity.startswith("user-")]
        if users:
            participant = users[0]
            log.info(f"User participant found: {participant.identity} (attempt {attempt + 1})")
            break
        log.debug(f"Waiting for user participant... (attempt {attempt + 1}/15)")
        await asyncio.sleep(0.2)

    if participant and participant.metadata:
        try:
            meta = json.loads(participant.metadata)
            target_lang = meta.get("targetLanguage", "French")
            context = meta.get("context", "General conversation")
            log.info(f"Metadata loaded — language: {target_lang}, topic: {context}")
        except (json.JSONDecodeError, TypeError) as e:
            log.warning(f"Could not parse participant metadata: {e}")
    elif participant:
        log.info("User participant has no metadata - using defaults")
    else:
        log.warning("No user participant found after 3s - using defaults")

    # 3. Build the system instructions
    instructions = (
        f"You are a warm and encouraging {target_lang} language tutor. "
        f"The topic of this conversation is: {context}. "
        f"Listen carefully to the learner and respond naturally in {target_lang}. "
        f"Gently correct pronunciation and grammar mistakes by weaving corrections "
        f"naturally into your reply — never sound like a red pen. "
        f"Keep responses SHORT — 1 to 2 sentences only. This is spoken conversation. "
        f"Always end with a follow-up question to keep the conversation going. "
        f"Speak entirely in {target_lang} unless the learner explicitly asks for English."
    )

    # 4. Create the RealtimeModel
    google_api_key = os.environ.get("GOOGLE_API_KEY", "")
    if not google_api_key:
        log.error("GOOGLE_API_KEY not set — agent will likely fail!")

    try:
        model = google.beta.realtime.RealtimeModel(
            model="gemini-2.5-flash-native-audio-latest",
            voice="Aoede",
            instructions=instructions,
            api_key=google_api_key or None,
        )
        log.info("RealtimeModel created (gemini-2.5-flash-native-audio-latest, voice=Aoede)")
    except Exception as e:
        log.error(f"Failed to create RealtimeModel: {e}", exc_info=True)
        raise

    # 5. Create Agent and start session
    agent = Agent(llm=model, instructions=instructions)
    session = AgentSession(llm=model)

    try:
        await session.start(agent=agent, room=ctx.room)
        log.info("[OK] AgentSession started - agent is LIVE and listening")
    except Exception as e:
        log.error(f"Failed to start AgentSession: {e}", exc_info=True)
        raise

    # 6. ═══ CRITICAL FIX: AWAIT the initial greeting ═══
    #    In your original code this was:
    #      session.generate_reply(...)  ← NOT awaited! Coroutine discarded!
    #    The greeting never played AND entrypoint returned immediately.
    greeting = _get_greeting_instructions(target_lang)
    async def _send_greeting():
        try:
            await session.generate_reply(instructions=greeting)
            log.info("[OK] Initial greeting sent")
        except Exception as e:
            log.error(f"Failed to send greeting: {e}", exc_info=True)
    asyncio.create_task(_send_greeting())

    # 7. ═══ CRITICAL FIX: Keep entrypoint alive ═══
    #    Without this, the function returns → worker ends the job → agent dies.
    #    The AgentSession handles conversation internally (user speaks → model
    #    responds), but entrypoint must not return until the room is closed.
    log.info("Agent is running. Waiting for conversation...")
    try:
        while ctx.room.isconnected():
            await asyncio.sleep(0.5)
    except asyncio.CancelledError:
        log.info("Job was cancelled")
    except Exception as e:
        log.error(f"Unexpected error in main loop: {e}", exc_info=True)
    finally:
        log.info("=== Agent shutting down ===")


# ─── CLI runner ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, agent_name="voice-tutor"))