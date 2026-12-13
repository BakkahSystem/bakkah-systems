
import os
from functools import lru_cache

from dotenv import load_dotenv

from openai import (
    OpenAI,
    APITimeoutError,
    APIConnectionError,
    RateLimitError,
    APIStatusError
)


load_dotenv()


@lru_cache(maxsize=1)
def get_client():

    api_key = os.getenv("OPENROUTER_API_KEY")

    base_url = os.getenv(
        "OPENROUTER_BASE_URL",
        "https://openrouter.ai/api/v1"
    )

    if not api_key:
        raise RuntimeError(
            "OpenRouter API key is missing."
        )

    return OpenAI(
        api_key=api_key,
        base_url=base_url,
        timeout=60.0,
        max_retries=1
    )


def ask_llm(system_prompt, user_prompt):

    model = os.getenv("OPENROUTER_MODEL")

    if not model:
        raise RuntimeError(
            "OpenRouter model is missing."
        )

    try:

        client = get_client()

        response = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": user_prompt
                }
            ],
            temperature=0.1
        )

        if not response.choices:
            raise RuntimeError(
                "The AI returned no choices."
            )

        content = response.choices[0].message.content

        if not content or not content.strip():
            raise RuntimeError(
                "The AI returned an empty response."
            )

        return content.strip()

    except APITimeoutError as error:

        raise RuntimeError(
            "AI request timed out."
        ) from error

    except RateLimitError as error:

        raise RuntimeError(
            "AI rate limit reached."
        ) from error

    except APIConnectionError as error:

        raise RuntimeError(
            "Unable to connect to the AI provider."
        ) from error

    except APIStatusError as error:

        raise RuntimeError(
            f"AI provider returned HTTP {error.status_code}."
        ) from error


if __name__ == "__main__":

    print("Testing AI connection...")

    try:

        result = ask_llm(
            system_prompt="You are a helpful assistant.",
            user_prompt="Reply only with: Connection successful."
        )

        print(result)

    except (RuntimeError, ValueError) as error:

        print("Error:", error)
