import os
import sys
import json
import argparse
from dotenv import load_dotenv

# Reconfigure stdout to use UTF-8
if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

# Add workspace directory to path
sys.path.append(os.getcwd())

# Load .env files — override=False means real env vars (injected by Render) always win
load_dotenv(dotenv_path=".env", override=False)
load_dotenv(dotenv_path="Fitbro/.env", override=False)
# Do NOT load Fitbro/.adk/.env — it may contain placeholder keys from development

# Verify API key is available before importing agents (which initialise the SDK)
_api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
if not _api_key:
    print(json.dumps({"error": "GEMINI_API_KEY is not set in the environment. Add it in Render → Environment → Environment Variables and redeploy."}))
    sys.exit(1)

from Fitbro.agent import root_agent, workout_agent, diet_agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.adk.memory import InMemoryMemoryService
from google.genai import types

def main():
    parser = argparse.ArgumentParser(description="Run FitBro ADK agent.")
    parser.add_argument("--agent", required=True, choices=["fit_bro", "gym_bro", "mr_cook"], help="Agent ID to run")
    parser.add_argument("--user_id", default="default_user", help="User ID")
    parser.add_argument("--session_id", default="default_session", help="Session ID")
    parser.add_argument("--message", required=True, help="User message query")
    parser.add_argument("--profile", help="JSON string of athlete biometrics")

    args = parser.parse_args()

    # Map agent ID to ADK agent
    if args.agent == "fit_bro":
        agent = root_agent
    elif args.agent == "gym_bro":
        agent = workout_agent
    elif args.agent == "mr_cook":
        agent = diet_agent
    else:
        print(json.dumps({"error": f"Unknown agent: {args.agent}"}))
        return

    # Use in-memory session service (works on any platform, no file path issues)
    session_service = InMemorySessionService()
    memory_service = InMemoryMemoryService()

    runner = Runner(
        agent=agent,
        app_name="FitBroApp",
        session_service=session_service,
        memory_service=memory_service,
    )

    # Ensure the session exists (use sync helper; create if not already there)
    existing = session_service.get_session_sync(
        app_name="FitBroApp",
        user_id=args.user_id,
        session_id=args.session_id,
    )
    if not existing:
        session_service.create_session_sync(
            app_name="FitBroApp",
            user_id=args.user_id,
            session_id=args.session_id,
        )

    # Process user profile if provided
    query_text = args.message
    if args.profile:
        try:
            profile = json.loads(args.profile)
            profile_str = (
                f"[Athlete Bio-Profile - Name: {profile.get('name', 'John Doe')}, "
                f"Gender: {profile.get('gender', 'Male')}, "
                f"Age: {profile.get('age', '28')}, "
                f"Weight: {profile.get('weight', '84')} kg, "
                f"Height: {profile.get('height', '182')} cm, "
                f"Goal: {profile.get('goal', 'Build Muscle')}]\n"
            )
            query_text = profile_str + query_text
        except Exception:
            pass

    msg_content = types.Content(
        role="user",
        parts=[types.Part.from_text(text=query_text)]
    )

    try:
        events = list(runner.run(
            user_id=args.user_id,
            session_id=args.session_id,
            new_message=msg_content
        ))

        # Find the final agent response: prefer is_final_response(), fall back to
        # the last event that carries plain text from the model.
        final_text = None
        error_msg = None

        for ev in reversed(events):
            if ev.error_message:
                error_msg = ev.error_message
                break
            if hasattr(ev, 'is_final_response') and ev.is_final_response():
                if ev.content and ev.content.parts:
                    for part in ev.content.parts:
                        if getattr(part, 'text', None):
                            final_text = part.text
                            break
                if final_text:
                    break

        # Fallback: pick any event with text if final marker not found
        if not final_text and not error_msg:
            for ev in reversed(events):
                if ev.content and ev.content.parts:
                    for part in ev.content.parts:
                        if getattr(part, 'text', None):
                            final_text = part.text
                            break
                    if final_text:
                        break

        if error_msg:
            print(json.dumps({"error": error_msg}))
        elif final_text:
            print(json.dumps({"response": final_text}))
        else:
            print(json.dumps({"error": "No response was generated by the agent."}))

    except Exception as e:
        print(json.dumps({"error": str(e)}))

if __name__ == "__main__":
    main()
