import os
from fastapi import APIRouter, UploadFile, File, Depends
from fastapi_clerk_auth import ClerkConfig, ClerkHTTPBearer, HTTPAuthorizationCredentials
from openai import OpenAI

router = APIRouter()

clerk_config = ClerkConfig(jwks_url=os.getenv("CLERK_JWKS_URL"))
clerk_guard = ClerkHTTPBearer(clerk_config)

client = OpenAI()

@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard),
):
    # Acceptable formats: mp3, wav, m4a
    audio_bytes = await file.read()

    # Call Whisper
    result = client.audio.transcriptions.create(
        model="gpt-4o-transcribe",  # Whisper v3 / v2 depending on your plan
        file=("audio.m4a", audio_bytes),
        response_format="text"
    )

    return {"transcription": result}
