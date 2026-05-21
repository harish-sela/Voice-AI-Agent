from fastapi import FastAPI, WebSocket

app = FastAPI(title="AI Voice Service")

@app.get("/")
def root():
    return {"status": "voice service ready"}


@app.websocket('/ws')
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            data = await ws.receive_text()
            # Placeholder: handle audio frames / signaling
            await ws.send_text(f"echo: {data}")
    except Exception:
        await ws.close()
