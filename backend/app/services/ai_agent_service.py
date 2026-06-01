"""GPT-4.1-mini AI agent for analysing inbound customer WhatsApp replies."""
from __future__ import annotations

import json
from typing import Optional

from app.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)
settings = get_settings()

SYSTEM_PROMPT = """You are a healthcare follow-up assistant for a medical clinic.
A patient has replied to a follow-up WhatsApp message.

Your job:
1. Analyze the patient's reply to decide if follow-up is needed.
2. Return JSON with keys:
   - "disposition": one of "follow_up_required", "not_required", "agent_intervention_required", "off_topic"
   - "reply": a SHORT reply message (max 2 sentences) if applicable, else null

Rules:
- If the patient says they are unwell, in pain, need a doctor call, or want a follow-up
  → disposition: "follow_up_required"
  → reply: "Your follow-up will be scheduled. You will receive a call from the doctor shortly."
- If the patient says they are fine, recovered, feeling better, or no longer need help
  → disposition: "not_required"
  → reply: "Thank you! We hope you continue to feel well. Take care."
- If the message is health-related but AMBIGUOUS — you cannot clearly decide whether
  follow-up is required or not (e.g. patient asks a question, gives a mixed response,
  or the reply is unclear)
  → disposition: "agent_intervention_required"
  → reply: null
- If the message is completely off-topic (not health or follow-up related at all)
  → disposition: "off_topic"
  → reply: null
- Only use the exact reply text shown above. Do not paraphrase or add anything else.
- Return ONLY valid JSON. No explanation. No markdown fences."""


async def analyze_customer_reply(
    customer_name: str,
    message_text: str,
    conversation_history: list[dict] | None = None,
) -> dict:
    """
    Analyse an inbound customer message using GPT-4.1-mini.

    Returns a dict with keys:
        disposition: "follow_up_required" | "not_required" | "off_topic"
        reply: str | None
    """
    if not settings.OPENAI_API_KEY:
        logger.warning("OPENAI_API_KEY not configured — skipping AI analysis")
        return {"disposition": "off_topic", "reply": None}

    try:
        from openai import AsyncOpenAI  # imported lazily so missing package doesn't break app

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

        messages: list[dict] = [{"role": "system", "content": SYSTEM_PROMPT}]

        # Optionally include last few conversation turns for context
        if conversation_history:
            for item in conversation_history[-5:]:
                role = "assistant" if item.get("direction") == "outbound" else "user"
                content = item.get("content", "")
                if content:
                    messages.append({"role": role, "content": content})

        # The actual customer reply to analyse
        user_prompt = f"Patient name: {customer_name}\nPatient reply: {message_text}"
        messages.append({"role": "user", "content": user_prompt})

        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=messages,
            temperature=0,
            max_tokens=200,
        )

        raw = response.choices[0].message.content or "{}"
        result = json.loads(raw)

        disposition = result.get("disposition", "agent_intervention_required")
        if disposition not in ("follow_up_required", "not_required", "agent_intervention_required", "off_topic"):
            disposition = "agent_intervention_required"

        return {"disposition": disposition, "reply": result.get("reply")}

    except json.JSONDecodeError as e:
        logger.error("AI agent returned invalid JSON: %s", e)
        return {"disposition": "off_topic", "reply": None}
    except Exception as e:
        logger.exception("AI agent error: %s", e)
        return {"disposition": "off_topic", "reply": None}
