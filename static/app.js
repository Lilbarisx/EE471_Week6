document.addEventListener("DOMContentLoaded", () => {
    const textInput = document.getElementById("text-input");
    const synthesizeBtn = document.getElementById("synthesize-btn");
    const clearBtn = document.getElementById("clear-btn");
    const statusMessage = document.getElementById("status-message");
    const audioPanel = document.getElementById("audio-output");
    const audioPlayer = document.getElementById("audio-player");
    const downloadBtn = document.getElementById("download-btn");

    function showStatus(message, isError = false) {
        statusMessage.textContent = message;
        statusMessage.classList.remove("hidden");
        if (isError) {
            statusMessage.style.backgroundColor = "#ffebee";
            statusMessage.style.color = "#c62828";
        } else {
            statusMessage.style.backgroundColor = "var(--success-bg)";
            statusMessage.style.color = "var(--success-text)";
        }
    }

    function resetUI() {
        textInput.value = "";
        statusMessage.classList.add("hidden");
        audioPanel.classList.add("hidden");
        audioPlayer.pause();
        audioPlayer.currentTime = 0;
    }

    clearBtn.addEventListener("click", resetUI);

    synthesizeBtn.addEventListener("click", async () => {
        const text = textInput.value.trim();
        if (!text) {
            showStatus("⚠ Please enter text to synthesize.", true);
            return;
        }

        // UI Loading state
        synthesizeBtn.disabled = true;
        synthesizeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Synthesizing...';
        statusMessage.classList.add("hidden");
        audioPanel.classList.add("hidden");

        try {
            const response = await fetch('/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: text })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                showStatus("✓ Speech synthesized successfully!");
                // Update audio player
                audioPlayer.src = data.audio_url;
                downloadBtn.href = data.audio_url;
                audioPanel.classList.remove("hidden");
                // Auto play optional: audioPlayer.play();
            } else {
                showStatus(data.error || "An error occurred.", true);
            }
        } catch (error) {
            showStatus("Network error occurred.", true);
        } finally {
            synthesizeBtn.disabled = false;
            synthesizeBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Synthesize Speech';
        }
    });
});
