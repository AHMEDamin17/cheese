"""
LiveKit Voice Tutor Agent.

Performance/robustness fixes vs. previous version:
  * Reads dispatch metadata directly from the job (instant) instead of
    polling remote_participants for up to 3s — shaves startup latency.
  * Normalizes language values: accepts BOTH codes ("fr") and names
    ("French") so the greeting templates and instructions always match.
  * Clean keep-alive: blocks on a single Event set on room disconnect
    instead of a busy poll loop.
  * Defensive error handling around every external step.
"""
import os
import json
import asyncio
import logging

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


# ─── Language normalization ─────────────────────────────────────────────────

# Map ISO code -> English name. The DB/preferences store codes (e.g. "fr"),
# but the greeting templates below are keyed by the full English name.
_LANG_CODE_TO_NAME: dict[str, str] = {
    "en": "English", "tr": "Turkish", "es": "Spanish", "de": "German",
    "fr": "French", "it": "Italian", "pt": "Portuguese", "ru": "Russian",
    "ja": "Japanese", "ko": "Korean", "zh": "Chinese", "ar": "Arabic",
    "hi": "Hindi", "nl": "Dutch", "pl": "Polish", "sv": "Swedish",
}


def _normalize_language(value: str | None) -> str:
    """Accept a code or a name and return the canonical English name."""
    if not value:
        return "English"
    value = value.strip()
    cap = value.capitalize()
    # Already a known full name (matches a greeting template).
    if cap in _GREETING_TEMPLATES:
        return cap
    # Try as an ISO code.
    mapped = _LANG_CODE_TO_NAME.get(value.lower())
    if mapped:
        return mapped
    # Unknown — pass through capitalized so the model still has something.
    return cap or "English"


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
    "Turkish": (
        "Öğrenciyi Türkçe olarak sıcak bir şekilde selamlayın. Örneğin "
        "'Merhaba! Ben Türkçe öğretmeninizim. Bugün ne alıştırmak istersiniz?' "
        "gibi bir şey söyleyin. En fazla 1-2 kısa cümle."
    ),
    "Hindi": (
        "Hindi mein learner ka svagat karein. Kuch is tarah kahiye "
        "'Namaste! Main aapka Hindi tutor hoon. Aaj aap kya abhyas karna chahenge?' "
        "1-2 chhote vakya rakhein."
    ),
    "Dutch": (
        "Begroet de leerling hartelijk in het Nederlands. Zeg iets als "
        "'Hallo! Ik ben je Nederlands-docent. Wat wil je vandaag oefenen?' "
        "Maximaal 1-2 korte zinnen."
    ),
    "Polish": (
        "Powitaj uczucia po polsku. Powiedz coś w stylu "
        "'Cześć! Jestem twoim nauczycielem języka polskiego. Co chciałbyś dziś ćwiczyć?' "
        "Maksymalnie 1-2 krótkie zdania."
    ),
    "Swedish": (
        "Hälsa eleven varmt på svenska. Säg något i stil med "
        "'Hej! Jag är din svensklärare. Vad vill du öva idag?' "
        "Högst 1-2 korta meningar."
    ),
}


def _get_greeting_instructions(target_lang: str) -> str:
    return _GREETING_TEMPLATES.get(
        target_lang,
        f"Greet the learner warmly in {target_lang}. Introduce yourself briefly. "
        f"Ask what they'd like to practice today. Keep it to 1-2 short sentences.",
    )


# ─── Metadata loading ──────────────────────────────────────────────────────

def _parse_metadata(raw: str | None) -> dict:
    """Best-effort JSON parse of a metadata string."""
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    except (json.JSONDecodeError, TypeError) as e:
        log.warning(f"Could not parse metadata: {e}")
        return {}


def _load_context(ctx: JobContext) -> tuple[str, str]:
    """
    Resolve (target_language_name, context) as fast as possible.

    1. Dispatch/job metadata is available immediately (no waiting).
    2. Fall back to the user participant's metadata if present.
    3. Fall back to defaults.
    """
    target_lang = "English"
    context = "General conversation"

    # Fast path: metadata carried by the dispatch/job itself.
    meta = _parse_metadata(getattr(getattr(ctx, "job", None), "metadata", None))

    # Fallback: the joining user participant carries the same metadata.
    if not meta:
        users = [
            p for p in ctx.room.remote_participants.values()
            if p.identity.startswith("user-")
        ]
        if users:
            meta = _parse_metadata(users[0].metadata)
        else:
            log.debug("No user participant yet — using defaults")

    if meta:
        target_lang = meta.get("targetLanguage") or meta.get("target_language") or target_lang
        context = meta.get("context") or context

    return _normalize_language(target_lang), context


# ─── Main entrypoint ────────────────────────────────────────────────────────

async def entrypoint(ctx: JobContext):
    log.info("=== Agent job received ===")

    # 1. Connect to the room (audio only keeps it lightweight & low-latency)
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    log.info(f"Connected to room: {ctx.room.name}")

    # 2. Resolve language + context instantly from dispatch metadata
    target_lang, context = _load_context(ctx)
    log.info(f"Context loaded — language: {target_lang}, topic: {context}")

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

    # 6. Send the initial greeting as a background task so the session loop
    #    isn't blocked by it.
    greeting = _get_greeting_instructions(target_lang)

    async def _send_greeting():
        try:
            await session.generate_reply(instructions=greeting)
            log.info("[OK] Initial greeting sent")
        except Exception as e:
            log.error(f"Failed to send greeting: {e}", exc_info=True)

    asyncio.create_task(_send_greeting())

    # 7. Keep the entrypoint alive until the room closes. The AgentSession
    #    drives the conversation internally; this just prevents the worker
    #    from ending the job prematurely.
    log.info("Agent is running. Waiting for conversation...")
    disconnect_event = asyncio.Event()

    def _on_disconnect(*_args):
        disconnect_event.set()

    ctx.room.on("disconnected", _on_disconnect)
    try:
        await disconnect_event.wait()
    except asyncio.CancelledError:
        log.info("Job was cancelled")
    finally:
        try:
            ctx.room.off("disconnected", _on_disconnect)
        except Exception:
            pass
        log.info("=== Agent shutting down ===")


# ─── CLI runner ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, agent_name="voice-tutor"))
