from google.adk.agents import Agent, SequentialAgent, ParallelAgent, LoopAgent
from google.adk.models.google_llm import Gemini
from google.adk.runners import InMemoryRunner
from google.adk.tools import AgentTool, FunctionTool, google_search
from google.genai import types

# print("✅ ADK components imported successfully.")

retry_config=types.HttpRetryOptions(
    attempts=2,  # Maximum retry attempts
    exp_base=7,  # Delay multiplier
    initial_delay=1,
    http_status_codes=[429, 500, 503, 504], # Retry on these HTTP errors
)


# Research Agent: Its job is to use the google_search tool and present findings.
diet_agent = Agent(
    name="DietAgent",
    model=Gemini(
        model="gemini-2.5-flash-lite",
        retry_options=retry_config
    ),
    instruction="""You are a specialized diet planner agent. Your only job is to use the
    google_search tool to make a structured diet plan on users need,before giving any plan understand users physic like his/her age,weight and height and solve any diet and nutrition related querie only don't answer to any unrelated request,politely refuse it,
    give answer in less than 100 words""",
    tools=[google_search],
    output_key="diet_plan",  # The result of this agent will be stored in the session state with this key.
)

# print("✅ research_agent created.")

# Research Agent: Its job is to use the google_search tool and present findings.
workout_agent = Agent(
    name="WorkOutAgent",
    model=Gemini(
        model="gemini-2.5-flash-lite",
        retry_options=retry_config
    ),
    instruction="""You are a gym trainer agent. Your only job is to solve queries of the user physical fitness and plan workout routine only don't answer to any unrelated request,politely refuse it,
    use google_tool as a tool for research your answers should be polite and give a structured and neat answer in less than 200 words keep it simple,
    use point format wherever possible and keep it beginner friendly""",
    tools=[google_search],
    output_key="workout_plan",
    )

# print("✅ workout_agent created.")

# Research Agent: Its job is to use the google_search tool and present findings.
root_agent = Agent(
    name="RootAgent",
    model=Gemini(
        model="gemini-2.5-flash-lite",
        retry_options=retry_config
    ),
    instruction="""You are a fitness expert your work is to solve peoples query related to fitness and physical health related querie only, don't answer to any unrelated request,politely refuse it. Call 'DietAgent' for planning the diet and call 'WorkOutAgent' to plan workout before giving any plan take data from user like there age,weight and height""",
    tools=[AgentTool(diet_agent), AgentTool(workout_agent)],
    )

# print("✅ workout_agent created.")