import os
from functools import lru_cache

from dotenv import load_dotenv
from openai import (
    OpenAI,
    APITimeoutError,
    APIConnectionError,
    RateLimitError,
    APIStatusError,
)

load_dotenv()


def _resolve_provider_config():
    groq_key = os.getenv("GROQ_API_KEY")
    if groq_key:
        api_key = groq_key
        base_url = (os.getenv("GROQ_BASE_URL") or "https://api.groq.com/openai/v1").rstrip("/")
        model = os.getenv("GROQ_MODEL") or os.getenv("GROQ_DEFAULT_MODEL") or "openai/gpt-oss-120b"
        return api_key, base_url, model

    api_key = os.getenv("OPENROUTER_API_KEY")
    base_url = (os.getenv("OPENROUTER_BASE_URL") or "https://openrouter.ai/api/v1").rstrip("/")
    model = os.getenv("OPENROUTER_MODEL") or os.getenv("OPENROUTER_DEFAULT_MODEL")
    return api_key, base_url, model


@lru_cache(maxsize=1)
def get_client():
    api_key, base_url, _ = _resolve_provider_config()
    if not api_key:
        raise RuntimeError("LLM API key is missing (GROQ_API_KEY or OPENROUTER_API_KEY).")

    return OpenAI(
        api_key=api_key,
        base_url=base_url,
        timeout=60.0,
        max_retries=1,
        default_headers={"User-Agent": "curl/8.0"},
    )


def ask_llm(system_prompt, user_prompt):
    _, _, model = _resolve_provider_config()
    if not model:
        raise RuntimeError("LLM model is missing (GROQ_MODEL or OPENROUTER_MODEL).")

    try:
        client = get_client()
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
        )
        if not response.choices:
            raise RuntimeError("The AI returned no choices.")
        content = response.choices[0].message.content
        if not content or not content.strip():
            raise RuntimeError("The AI returned an empty response.")
        return content.strip()
    except APITimeoutError as error:
        raise RuntimeError("AI request timed out.") from error
    except RateLimitError as error:
        raise RuntimeError("AI rate limit reached.") from error
    except APIConnectionError as error:
        raise RuntimeError("Unable to connect to the AI provider.") from error
    except APIStatusError as error:
        raise RuntimeError(f"AI provider returned HTTP {error.status_code}.") from error