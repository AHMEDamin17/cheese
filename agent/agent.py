import os
import json
from dotenv import load_dotenv
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.agents.voice import Agent, AgentSession
from livekit.plugins import google

load_dotenv()

async def entrypoint(ctx: JobContext):
    # Connect to the room (audio only for this use case)
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    # We can read participant metadata to customize the prompt
    # The Node.js backend will inject metadata into the token
    # If no metadata is found, we fall back to a default
    instructions = (
        "You are a strict language tutor. "
        "Listen closely to my pronunciation and correct my mistakes. "
        "Speak entirely in the target language unless I ask for English."
    )

    participant = list(ctx.room.remote_participants.values())[0] if ctx.room.remote_participants else None
    
    if participant and participant.metadata:
        try:
            meta = json.loads(participant.metadata)
            target_lang = meta.get("targetLanguage", "French")
            context = meta.get("context", "General conversation")
            
            instructions = (
                f"You are a strict {target_lang} language tutor. "
                f"The topic of this conversation is: {context}. "
                f"Listen closely to my pronunciation and correct my accent. "
                f"Speak entirely in {target_lang} unless I ask for English."
            )
            print(f"Loaded instructions for {target_lang}: {context}")
        except Exception as e:
            print(f"Could not parse metadata: {e}")

    # Initialize the Native Audio Gemini Model
    model = google.beta.realtime.RealtimeModel(
        model="models/gemini-2.0-flash-exp", # Using gemini-2.0-flash as it's the widely supported one
        voice="Aoede",
    )

    # Create the new 1.0 Agent
    agent = Agent(
        llm=model,
        instructions=instructions
    )
    
    # Start the agent session
    session = AgentSession(llm=model)
    await session.start(agent, room=ctx.room)
    
    # Provide an initial greeting
    session.chat_ctx.append(
        role="assistant", 
        text="Hello! I am your language tutor. Are you ready to start?"
    )

if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
