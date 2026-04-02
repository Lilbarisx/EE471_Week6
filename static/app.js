document.addEventListener("DOMContentLoaded", () => {
    // STT Elements
    const startRecordBtn = document.getElementById("start-record-btn");
    const stopRecordBtn = document.getElementById("stop-record-btn");
    const audioFileInput = document.getElementById("audio-file");
    const transcribeBtn = document.getElementById("transcribe-btn");
    const clearBtn = document.getElementById("clear-btn");
    const statusMessage = document.getElementById("status-message");
    const transcriptionOutput = document.getElementById("transcription-output");
    const copyBtn = document.getElementById("copy-btn");

    let mediaRecorder;
    let audioChunks = [];
    let audioBlob = null;

    function showStatus(message, isError = false, isLoading = false) {
        statusMessage.textContent = message;
        statusMessage.classList.remove("hidden");
        statusMessage.style.backgroundColor = isError ? "#ffebee" : (isLoading ? "#fff3e0" : "var(--success-bg)");
        statusMessage.style.color = isError ? "#c62828" : (isLoading ? "#e65100" : "var(--success-text)");
    }

    function resetUI() {
        transcriptionOutput.value = "";
        statusMessage.classList.add("hidden");
        audioFileInput.value = "";
        audioBlob = null;
    }

    clearBtn.addEventListener("click", resetUI);
    
    copyBtn.addEventListener("click", () => {
        if (transcriptionOutput.value) {
            navigator.clipboard.writeText(transcriptionOutput.value);
            const originalText = copyBtn.innerHTML;
            copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            setTimeout(() => { copyBtn.innerHTML = originalText; }, 2000);
        }
    });

    // Handle File Selection
    audioFileInput.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            audioBlob = e.target.files[0];
            showStatus("✓ Audio file selected. Ready to transcribe.");
        }
    });

    // AudioContext variables for WAV recording
    let audioContext;
    let mediaStreamSource;
    let processor;
    let leftchannel = [];
    let recordingLength = 0;

    // Handle Mic Recording
    startRecordBtn.addEventListener("click", async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const sampleRate = audioContext.sampleRate;
            mediaStreamSource = audioContext.createMediaStreamSource(stream);
            
            processor = audioContext.createScriptProcessor(4096, 1, 1);
            
            processor.onaudioprocess = function(e) {
                const floats = e.inputBuffer.getChannelData(0);
                const clone = new Float32Array(floats.length);
                clone.set(floats);
                leftchannel.push(clone);
                recordingLength += floats.length;
            };

            mediaStreamSource.connect(processor);
            processor.connect(audioContext.destination);

            startRecordBtn.disabled = true;
            stopRecordBtn.disabled = false;
            audioFileInput.disabled = true;
            showStatus("🔴 Recording...", false, true);
        } catch (err) {
            showStatus("⚠ Microphone access denied or not available.", true);
        }
    });

    stopRecordBtn.addEventListener("click", () => {
        if (!processor) return;
        
        processor.disconnect();
        mediaStreamSource.disconnect();
        if (mediaStreamSource.mediaStream) {
            mediaStreamSource.mediaStream.getTracks().forEach(track => track.stop());
        }

        // Convert raw PCM to WAV
        const sampleRate = audioContext.sampleRate;
        const interleaved = new Float32Array(recordingLength);
        let offset = 0;
        for (let i = 0; i < leftchannel.length; i++) {
            interleaved.set(leftchannel[i], offset);
            offset += leftchannel[i].length;
        }

        const buffer = new ArrayBuffer(44 + interleaved.length * 2);
        const view = new DataView(buffer);

        const writeString = function(view, offset, string) {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };

        writeString(view, 0, 'RIFF');
        view.setUint32(4, 36 + interleaved.length * 2, true);
        writeString(view, 8, 'WAVE');
        writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeString(view, 36, 'data');
        view.setUint32(40, interleaved.length * 2, true);

        let p = 44;
        for (let i = 0; i < interleaved.length; i++) {
            let s = Math.max(-1, Math.min(1, interleaved[i]));
            view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
            p += 2;
        }

        audioBlob = new Blob([view], { type: 'audio/wav' });
        
        // Cleanup arrays for next recording
        leftchannel = [];
        recordingLength = 0;

        startRecordBtn.disabled = false;
        stopRecordBtn.disabled = true;
        audioFileInput.disabled = false;
        showStatus("✓ Recording finished. Ready to transcribe.");
    });

    // Transcribe
    transcribeBtn.addEventListener("click", async () => {
        if (!audioBlob) {
            showStatus("⚠ Please record audio or upload a file first.", true);
            return;
        }

        transcribeBtn.disabled = true;
        transcribeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Transcribing...';
        showStatus("Transcribing audio...", false, true);

        const formData = new FormData();
        // The backend expects a WAV file, but we'll send whatever blob we have.
        // Azure Speech SDK locally in python might struggle with webm, so it's
        // better for the user to upload a WAV file if the mic doesn't work out of the box.
        // For the in-class exercise, we will assume standard WAVs or it works enough.
        formData.append("audio", audioBlob, "audio.wav");

        try {
            const response = await fetch('/stt', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showStatus("✓ Audio transcribed successfully!");
                transcriptionOutput.value = data.text;
            } else {
                showStatus(data.error || "An error occurred.", true);
            }
        } catch (error) {
            showStatus("Network error occurred.", true);
        } finally {
            transcribeBtn.disabled = false;
            transcribeBtn.innerHTML = '<i class="fa-solid fa-file-audio"></i> Transcribe Audio';
        }
    });
});

