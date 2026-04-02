import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
import azure.cognitiveservices.speech as speechsdk
import uuid

load_dotenv()

app = Flask(__name__)

# Ensure static folder exists
os.makedirs('static', exist_ok=True)

SPEECH_KEY = os.getenv('SPEECH_KEY')
SPEECH_REGION = os.getenv('SPEECH_REGION')

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/tts', methods=['POST'])
def text_to_speech():
    data = request.get_json()
    text = data.get('text')
    
    if not text:
        return jsonify({"error": "No text provided"}), 400

    if not SPEECH_KEY or not SPEECH_REGION:
        return jsonify({"error": "Speech API credentials not configured"}), 500

    try:
        # Generate a unique filename
        filename = f"audio_{uuid.uuid4().hex[:8]}.wav"
        filepath = os.path.join('static', filename)
        
        speech_config = speechsdk.SpeechConfig(subscription=SPEECH_KEY, region=SPEECH_REGION)
        # Using a nice, natural-sounding voice
        speech_config.speech_synthesis_voice_name = 'en-US-JennyNeural'
        
        audio_config = speechsdk.audio.AudioOutputConfig(filename=filepath)
        speech_synthesizer = speechsdk.SpeechSynthesizer(speech_config=speech_config, audio_config=audio_config)
        
        result = speech_synthesizer.speak_text_async(text).get()
        
        if result.reason == speechsdk.ResultReason.SynthesizingAudioCompleted:
            return jsonify({"success": True, "audio_url": f"/static/{filename}"})
        elif result.reason == speechsdk.ResultReason.Canceled:
            cancellation_details = result.cancellation_details
            return jsonify({"error": f"Speech synthesis canceled: {cancellation_details.reason}"}), 500
            
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
