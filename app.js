// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(err => console.log('SW registration failed:', err));
    });
}

document.addEventListener('DOMContentLoaded', () => {
    let currentBaseData = null;
    
    function updateUIWithData(data) {
        const plantNameSpan = document.getElementById('plant-name-span');
        const conditionSpan = document.getElementById('condition-span');
        const severitySpan = document.getElementById('severity-span');
        const severityProgress = document.getElementById('severity-progress');
        const treatmentUl = document.getElementById('treatment-list');

        if (plantNameSpan) plantNameSpan.innerHTML = data.plant_name || 'Unknown Plant';
        conditionSpan.innerHTML = data.disease;
        severitySpan.textContent = data.severity;
        
        const diseaseStr = (data.disease || '').toLowerCase();
        const severityStr = (data.severity || '').toLowerCase();
        const isHealthy = diseaseStr.includes('healthy') || 
                          severityStr.includes('safe') ||
                          severityStr.includes('none') ||
                          severityStr.includes('n/a');
        
        if (isHealthy) {
            conditionSpan.className = 'value highlight-primary';
            severityProgress.className = 'progress fill-primary';
            severityProgress.style.width = '100%';
        } else {
            conditionSpan.className = 'value highlight-danger';
            severityProgress.className = 'progress fill-danger';
            
            let w = '50%';
            if (severityStr.includes('high')) w = '85%';
            else if (severityStr.includes('low')) w = '25%';
            severityProgress.style.width = w;
        }
        
        treatmentUl.innerHTML = '';
        if (data.treatment && Array.isArray(data.treatment)) {
            data.treatment.forEach(t => {
                const li = document.createElement('li');
                li.textContent = t;
                treatmentUl.appendChild(li);
            });
        }
    }

    // Navigation Logic
    const sidebarItems = document.querySelectorAll('.sidebar .nav-links li');
    const contentSections = document.querySelectorAll('main .section');

    sidebarItems.forEach(item => {
        item.addEventListener('click', () => {
            sidebarItems.forEach(li => li.classList.remove('active'));
            item.classList.add('active');

            const targetId = item.getAttribute('data-section');
            contentSections.forEach(section => {
                section.style.display = (section.id === targetId) ? 'block' : 'none';
            });
        });
    });

    // -----------------------------------------
    // Disease Detection Logic
    // -----------------------------------------
    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('file-input');
    const imagePreview = document.getElementById('image-preview');
    const uploadedImage = document.getElementById('uploaded-image');
    const glowEffect = document.getElementById('glow-effect');
    
    const resultPlaceholder = document.getElementById('result-placeholder');
    const resultContent = document.getElementById('result-content');

    // Camera Logic
    const btnCamera = document.getElementById('btn-camera');
    const btnSnap = document.getElementById('btn-snap');
    const cameraView = document.getElementById('camera-view');
    const cameraStream = document.getElementById('camera-stream');
    const cameraCanvas = document.getElementById('camera-canvas');
    let videoTrack = null;

    btnCamera.addEventListener('click', async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            cameraStream.srcObject = stream;
            videoTrack = stream.getVideoTracks()[0];
            
            uploadArea.style.display = 'none';
            imagePreview.style.display = 'none';
            cameraView.style.display = 'block';
            btnCamera.style.display = 'none';
            btnSnap.style.display = 'inline-block';
        } catch (err) {
            alert("Camera access denied or unavilable.");
        }
    });

    btnSnap.addEventListener('click', () => {
        cameraCanvas.width = cameraStream.videoWidth;
        cameraCanvas.height = cameraStream.videoHeight;
        cameraCanvas.getContext('2d').drawImage(cameraStream, 0, 0);
        
        cameraCanvas.toBlob((blob) => {
            const file = new File([blob], "camera-snapshot.jpg", { type: "image/jpeg" });
            
            // Stop Camera
            if (videoTrack) videoTrack.stop();
            cameraView.style.display = 'none';
            btnSnap.style.display = 'none';
            btnCamera.style.display = 'inline-block';
            
            handleFileUpload(file);
        }, "image/jpeg", 0.95);
    });

    // Make entire drop area clickable
    uploadArea.addEventListener('click', () => fileInput.click());

    // Drag & Drop Events
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = 'var(--primary)';
        uploadArea.style.background = 'rgba(34, 197, 94, 0.1)';
        uploadArea.style.transform = 'scale(1.02)';
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.borderColor = '';
        uploadArea.style.background = '';
        uploadArea.style.transform = '';
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = '';
        uploadArea.style.background = '';
        uploadArea.style.transform = '';
        
        if(e.dataTransfer.files.length) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', function() {
        if(this.files.length) {
            handleFileUpload(this.files[0]);
        }
    });

    function handleFileUpload(file) {
        if(!file.type.startsWith('image/')) {
            alert('Please upload a valid image file (JPG, PNG).');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            // Display image
            uploadedImage.src = e.target.result;
            uploadArea.style.display = 'none';
            imagePreview.style.display = 'block';
            
            // Reset state
            glowEffect.style.opacity = '0';
            glowEffect.classList.remove('glow-animation');
            resultContent.style.display = 'none';
            resultPlaceholder.style.display = 'flex';
            
            // Show loading state
            resultPlaceholder.classList.add('scanning');
            resultPlaceholder.innerHTML = '<div class="scanner-line"></div><p>Analyzing image... Sending to AI backend</p>';
            
            // Prepare form data
            const formData = new FormData();
            formData.append('image', file);

            // Call backend API natively regardless of host domain
            fetch('/predict', {
                method: 'POST',
                body: formData
            })
            .then(response => response.json())
            .then(data => {
                if(data.error) {
                    resultPlaceholder.innerHTML = '<p class="highlight-danger">Error: ' + data.error + '</p>';
                    resultPlaceholder.classList.remove('scanning');
                } else {
                    currentBaseData = data;
                    updateUIWithData(data);
                    document.getElementById('language-select').value = "en-US";

                    // Save to local profile history cache
                    try {
                        let history = JSON.parse(localStorage.getItem('leafrise_history') || '[]');
                        history.unshift({
                            plant: data.plant_name || 'Unknown Plant',
                            disease: data.disease || 'Unknown Disease',
                            date: new Date().toLocaleDateString()
                        });
                        if(history.length > 20) history.pop();
                        localStorage.setItem('leafrise_history', JSON.stringify(history));
                    } catch(e) {}

                    // Activate glow effect
                    if(glowEffect) {
                        glowEffect.style.opacity = '1';
                        glowEffect.classList.add('glow-animation');
                    }

                    resultPlaceholder.style.display = 'none';
                    resultPlaceholder.classList.remove('scanning');
                    
                    // Show result panel
                    resultContent.style.display = 'flex';
                    resultContent.style.animation = 'floatUp 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
                }
            })
            .catch(err => {
                resultPlaceholder.innerHTML = '<p class="highlight-danger">Error connecting to backend.</p>';
                resultPlaceholder.classList.remove('scanning');
            });
        };
        reader.readAsDataURL(file);
    }

    const btnReset = document.getElementById('btn-reset');
    if (btnReset) {
        btnReset.addEventListener('click', () => {
            // Hide results
            resultContent.style.display = 'none';
            resultContent.style.animation = 'none';
            
            // Revert placeholder
            resultPlaceholder.innerHTML = '<div class="scanner-line"></div><p>Awaiting image upload...</p>';
            resultPlaceholder.style.display = 'flex';
            
            // Clear image preview
            uploadedImage.src = '';
            imagePreview.style.display = 'none';
            uploadArea.style.display = 'flex';
            
            // Reset Glow
            if(glowEffect) {
                glowEffect.style.opacity = '0';
                glowEffect.classList.remove('glow-animation');
            }
            
            // Clear file input
            fileInput.value = '';
            
            // Clear TTS
            window.speechSynthesis.cancel();
            if (window.currentAudioPlayer) {
                window.currentAudioPlayer.pause();
            }
            currentBaseData = null;
        });
    }

    // Translation Logic
    const btnTranslate = document.getElementById('btn-translate');
    const languageSelect = document.getElementById('language-select');
    
    if (btnTranslate) {
        btnTranslate.addEventListener('click', () => {
            if (!currentBaseData) return;
            const targetLang = languageSelect.options[languageSelect.selectedIndex].text;
            const targetLangCode = languageSelect.value;
            
            if (targetLangCode === 'en-US') {
                updateUIWithData(currentBaseData);
                return;
            }
            
            const originalText = btnTranslate.innerHTML;
            btnTranslate.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Translating...';
            btnTranslate.disabled = true;
            
            fetch('/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text_data: currentBaseData,
                    target_language: targetLang
                })
            })
            .then(res => res.json())
            .then(translatedData => {
                if (!translatedData.error) {
                    updateUIWithData(translatedData);
                } else {
                    alert("Translation Error: " + translatedData.error);
                }
            })
            .catch(err => alert("Translation failed. Ensure your backend is running."))
            .finally(() => {
                btnTranslate.innerHTML = originalText;
                btnTranslate.disabled = false;
            });
        });
    }

    // TTS / Audio Logic
    const btnSpeak = document.getElementById('btn-speak');

    if (btnSpeak) {
        btnSpeak.addEventListener('click', () => {
            if (window.currentAudioPlayer) {
                window.currentAudioPlayer.pause();
                window.currentAudioPlayer.currentTime = 0;
            }
            
            const plant = document.getElementById('plant-name-span').innerText;
            const cond = document.getElementById('condition-span').innerText;
            const sev = document.getElementById('severity-span').innerText;
            const treats = Array.from(document.getElementById('treatment-list').children)
                                .map(li => li.innerText).join('. ');
                                
            const speechText = `${plant}. ${cond}. ${sev}. ${treats}`;
            const selectedLang = languageSelect.value;
            
            const originalText = btnSpeak.innerHTML;
            btnSpeak.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading...';
            btnSpeak.disabled = true;
            
            fetch('/speak', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: speechText,
                    lang: selectedLang
                })
            })
            .then(res => res.json())
            .then(data => {
                if (data.audio_base64) {
                    window.currentAudioPlayer = new Audio("data:audio/mp3;base64," + data.audio_base64);
                    window.currentAudioPlayer.play();
                } else {
                    alert("Audio Error: " + data.error);
                }
            })
            .catch(err => alert("Failed to generate audio from backend."))
            .finally(() => {
                btnSpeak.innerHTML = originalText;
                btnSpeak.disabled = false;
            });
        });
    }

    // -----------------------------------------
    // Smart Crop Planning Logic
    // -----------------------------------------
    const btnPlan = document.getElementById('btn-plan');
    const cropCardsContainer = document.getElementById('crop-cards');
    
    let currentPlanData = null;

    // Geolocation additions
    const btnLocate = document.getElementById('btn-locate');
    const locStatus = document.getElementById('location-status');
    const liveTemp = document.getElementById('live-temp');
    const liveCity = document.getElementById('live-city');
    
    let currentGeo = { temp: 25, city: "Unknown Region" };

    if (btnLocate) {
        btnLocate.addEventListener('click', () => {
            locStatus.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Detecting location...';
            
            if ("geolocation" in navigator) {
                navigator.geolocation.getCurrentPosition(async (position) => {
                    const lat = position.coords.latitude;
                    const lon = position.coords.longitude;
                    
                    try {
                        const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
                        const geoData = await geoRes.json();
                        const city = geoData.address.city || geoData.address.town || geoData.address.county || "Your Region";
                        currentGeo.city = city;
                        if(liveCity) liveCity.innerText = city;

                        const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
                        const weatherData = await weatherRes.json();
                        const temp = weatherData.current_weather.temperature;
                        currentGeo.temp = temp;
                        if(liveTemp) liveTemp.innerText = `${temp}°C`;
                        
                        locStatus.innerHTML = `<span style="color: var(--primary);"><i class="fa-solid fa-check"></i> Location secured! Found ${city} at ${temp}°C</span>`;
                        
                        // Initialize Leaflet Map
                        const mapDiv = document.getElementById('farm-map');
                        if (mapDiv) {
                            mapDiv.style.display = 'block';
                            if (window.farmMap) {
                                window.farmMap.setView([lat, lon], 13);
                                window.farmMarker.setLatLng([lat, lon]);
                            } else {
                                window.farmMap = L.map('farm-map').setView([lat, lon], 13);
                                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                                    attribution: '© OpenStreetMap Server',
                                    maxZoom: 18
                                }).addTo(window.farmMap);
                                window.farmMarker = L.marker([lat, lon]).addTo(window.farmMap);
                            }
                        }
                    } catch (e) {
                        locStatus.innerHTML = "Could not fetch live weather. Using defaults.";
                    }
                }, (err) => {
                    locStatus.innerHTML = "Location permission denied. Please enable GPS.";
                });
            } else {
                locStatus.innerHTML = "Geolocation not supported by your browser.";
            }
        });
    }

    function renderCropPlanWithData(data) {
        cropCardsContainer.innerHTML = '';
        
        // Render Government Data Advisory
        const gwCard = document.getElementById('groundwater-card');
        const liveGw = document.getElementById('live-groundwater');
        if (gwCard && data.government_data) {
            gwCard.style.display = 'flex';
            liveGw.innerText = data.government_data.groundwater_level;
            
            const advHeader = document.createElement('div');
            advHeader.style.gridColumn = '1 / -1';
            advHeader.style.background = 'rgba(56, 189, 248, 0.05)';
            advHeader.style.border = '1px solid rgba(56, 189, 248, 0.3)';
            advHeader.style.padding = '1.2rem';
            advHeader.style.borderRadius = '12px';
            advHeader.style.marginBottom = '1rem';
            
            let suitColor = '#38bdf8';
            if (data.government_data.farming_suitability && data.government_data.farming_suitability.toLowerCase().includes('unsuitable')) suitColor = 'var(--danger)';
            else if (data.government_data.farming_suitability && data.government_data.farming_suitability.toLowerCase().includes('optimal')) suitColor = 'var(--primary)';
            
            advHeader.innerHTML = `
                <h4 style="color: ${suitColor}; margin-bottom: 8px; font-size: 1.1rem;">
                    <i class="fa-solid fa-building-columns"></i> Gov. Data Advisory: ${data.government_data.farming_suitability}
                </h4>
                <p style="font-size: 0.95rem; color: var(--text-color); line-height: 1.5;">
                    ${data.government_data.advisory}
                </p>
            `;
            cropCardsContainer.appendChild(advHeader);
        } else if (gwCard) {
            gwCard.style.display = 'none';
        }

        if(data.reason) {
            const reasonHeader = document.createElement('h4');
            reasonHeader.style.gridColumn = '1 / -1';
            reasonHeader.style.color = 'var(--accent)';
            reasonHeader.style.marginBottom = '0.5rem';
            reasonHeader.textContent = "AI Insight: " + data.reason;
            cropCardsContainer.appendChild(reasonHeader);
        }

        if (data.crops && Array.isArray(data.crops)) {
            data.crops.forEach((crop, index) => {
                const card = document.createElement('div');
                card.className = 'crop-card';
                card.style.animationDelay = `${index * 0.15}s`;
                
                const chartId = `chart-${Math.random().toString(36).substr(2, 9)}`;
                const prof = parseInt(crop.profitability) || 0;
                const waterUse = parseInt(crop.water_usage) || 0;
                const growth = parseInt(crop.growth_speed) || 0;
                
                card.innerHTML = `
                    <div class="market-badge" style="position: absolute; top: 15px; right: 15px; background: rgba(34, 197, 94, 0.15); border: 1px solid rgba(34,197,94,0.3); color: #22c55e; padding: 4px 10px; border-radius: 6px; font-size: 0.8rem; font-weight: 600;">
                        <i class="fa-solid fa-indian-rupee-sign"></i> ${crop.market_price || "Mandi: N/A"}
                    </div>
                    <div class="crop-card-icon">
                        <i class="fa-solid fa-leaf"></i>
                    </div>
                    <h4>${crop.name}</h4>
                    <span class="match-score">Match: ${crop.match || "High"}</span>
                    <p style="margin-bottom: 15px; font-size: 0.9rem; color: var(--text-muted);">${crop.desc || "Optimal condition chosen."}</p>
                    
                    <div style="height: 120px; width: 100%; position: relative;">
                        <canvas id="${chartId}"></canvas>
                    </div>
                `;
                
                cropCardsContainer.appendChild(card);
                
                setTimeout(() => {
                    card.classList.add('show');
                    const ctx = document.getElementById(chartId).getContext('2d');
                    new Chart(ctx, {
                        type: 'bar',
                        data: {
                            labels: ['Profit', 'Water Need', 'Growth'],
                            datasets: [{
                                data: [prof, waterUse, growth],
                                backgroundColor: [
                                    'rgba(34, 197, 94, 0.7)',
                                    'rgba(56, 189, 248, 0.7)',
                                    'rgba(234, 179, 8, 0.7)'
                                ],
                                borderRadius: 4
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            scales: {
                                y: { beginAtZero: true, max: 10, display: false },
                                x: { grid: { display: false }, ticks: { color: '#94a3b8', font: {size: 10} } }
                            },
                            plugins: { legend: { display: false } }
                        }
                    });
                }, 50);
            });
        }
    }

    if (btnPlan) {
        btnPlan.addEventListener('click', () => {
            const seasonSelect = document.getElementById('season-input');
            const waterSelect = document.getElementById('water-input');
            const season = seasonSelect ? seasonSelect.value : "Summer / Monsoon";
            const water = waterSelect ? waterSelect.value : "Medium (Rain-fed mostly)";

            cropCardsContainer.innerHTML = '';
            const tc = document.getElementById('plan-translation-controls');
            if (tc) tc.style.display = 'none';
            
            const originalContent = btnPlan.innerHTML;
            btnPlan.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing Climate Data...';
            btnPlan.style.opacity = '0.8';
            btnPlan.disabled = true;

            cropCardsContainer.innerHTML = `
                <div class="placeholder-wrapper" style="grid-column: 1 / -1;">
                    <p class="placeholder-text"><i class="fa-solid fa-circle-notch fa-spin"></i> Analyzing environmental factors and querying Gemini...</p>
                </div>
            `;

            const payload = {
                city: currentGeo.city,
                temp: currentGeo.temp,
                season: season,
                water: water
            };

            fetch('/recommend', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(res => res.json())
            .then(data => {
                btnPlan.innerHTML = originalContent;
                btnPlan.style.opacity = '1';
                btnPlan.disabled = false;
                
                if (data.error) {
                    cropCardsContainer.innerHTML = `
                        <div class="placeholder-wrapper" style="grid-column: 1 / -1; border-color: var(--danger);">
                            <p class="placeholder-text highlight-danger">Backend API Error: ${data.error}</p>
                        </div>
                    `;
                } else {
                    currentPlanData = data;
                    renderCropPlanWithData(data);
                    if (tc) {
                        tc.style.display = 'flex';
                        document.getElementById('plan-language-select').value = "en-US";
                    }
                }
            })
            .catch(err => {
                btnPlan.innerHTML = originalContent;
                btnPlan.style.opacity = '1';
                btnPlan.disabled = false;
                cropCardsContainer.innerHTML = `
                    <div class="placeholder-wrapper" style="grid-column: 1 / -1; border-color: var(--danger);">
                        <p class="placeholder-text highlight-danger">Error: Could not connect to backend API.</p>
                    </div>
                `;
            });
        });
    }

    // Plan Translation Logic
    const btnPlanTranslate = document.getElementById('btn-plan-translate');
    const planLanguageSelect = document.getElementById('plan-language-select');
    
    if (btnPlanTranslate) {
        btnPlanTranslate.addEventListener('click', () => {
            if (!currentPlanData) return;
            const targetLang = planLanguageSelect.options[planLanguageSelect.selectedIndex].text;
            const targetLangCode = planLanguageSelect.value;
            
            if (targetLangCode === 'en-US') {
                renderCropPlanWithData(currentPlanData);
                return;
            }
            
            const originalText = btnPlanTranslate.innerHTML;
            btnPlanTranslate.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Translating...';
            btnPlanTranslate.disabled = true;
            
            fetch('/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text_data: currentPlanData,
                    target_language: targetLang
                })
            })
            .then(res => res.json())
            .then(translatedData => {
                if (!translatedData.error) {
                    renderCropPlanWithData(translatedData);
                } else {
                    alert("Translation Error: " + translatedData.error);
                }
            })
            .catch(err => alert("Translation failed. Ensure your backend is running."))
            .finally(() => {
                btnPlanTranslate.innerHTML = originalText;
                btnPlanTranslate.disabled = false;
            });
        });
    }

    // Plan Speak Logic
    const btnPlanSpeak = document.getElementById('btn-plan-speak');
    if (btnPlanSpeak) {
        btnPlanSpeak.addEventListener('click', () => {
            if (window.currentAudioPlayer) {
                window.currentAudioPlayer.pause();
                window.currentAudioPlayer.currentTime = 0;
            }
            
            if(!currentPlanData) return;
            
            let speechText = "";
            let data = currentPlanData;

            // Extract the rendered text logically from the DOM to get the exact currently translated string
            const advisoryEl = document.querySelector('#crop-cards > div > p');
            const advisoryText = advisoryEl ? advisoryEl.innerText : "";
            
            const cropLabels = Array.from(document.querySelectorAll('.crop-card h4')).map(h4 => h4.innerText);
            const cropDescs = Array.from(document.querySelectorAll('.crop-card p')).map(p => p.innerText);
            
            speechText = `${advisoryText}. `;
            for(let i=0; i<cropLabels.length; i++) {
                speechText += `${cropLabels[i]}: ${cropDescs[i] || ""}. `;
            }
            
            const selectedLang = planLanguageSelect.value;
            
            const originalText = btnPlanSpeak.innerHTML;
            btnPlanSpeak.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading...';
            btnPlanSpeak.disabled = true;
            
            fetch('/speak', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: speechText,
                    lang: selectedLang
                })
            })
            .then(res => res.json())
            .then(data => {
                if (data.audio_base64) {
                    window.currentAudioPlayer = new Audio("data:audio/mp3;base64," + data.audio_base64);
                    window.currentAudioPlayer.play();
                } else {
                    alert("Audio Error: " + data.error);
                }
            })
            .catch(err => alert("Failed to generate audio from backend."))
            .finally(() => {
                btnPlanSpeak.innerHTML = originalText;
                btnPlanSpeak.disabled = false;
            });
        });
    }

    // -----------------------------------------
    // AI Assistant / Chat Logic
    // -----------------------------------------
    const chatInput = document.getElementById('chat-input');
    const btnSendChat = document.getElementById('btn-send-chat');
    const btnMicChat = document.getElementById('btn-mic');
    const chatHistory = document.getElementById('chat-history');
    
    // Web Speech API for Mic
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.lang = 'en-IN'; 
        recognition.interimResults = false;
        
        recognition.onstart = () => {
            btnMicChat.classList.add('mic-active');
            chatInput.placeholder = "Listening...";
        };
        
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            chatInput.value = transcript;
            sendChatMessage();
        };
        
        recognition.onerror = (e) => {
            console.error('Microphone error: ', e.error);
            btnMicChat.classList.remove('mic-active');
            chatInput.placeholder = "Type your agricultural question here...";
        };
        
        recognition.onend = () => {
            btnMicChat.classList.remove('mic-active');
            chatInput.placeholder = "Type your agricultural question here...";
        };
    } else {
        if(btnMicChat) {
            btnMicChat.style.display = 'none';
        }
    }

    if (btnMicChat && recognition) {
        btnMicChat.addEventListener('click', () => {
            recognition.start();
        });
    }

    function appendMessage(sender, text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${sender === 'user' ? 'user-message' : 'ai-message'}`;
        msgDiv.style.display = 'flex';
        msgDiv.style.gap = '15px';
        msgDiv.style.maxWidth = '85%';
        msgDiv.style.marginBottom = '15px';
        
        const iconClass = sender === 'user' ? 'fa-user' : 'fa-robot';
        
        // Convert markdown bolding and linebreaks
        let formattedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
        
        msgDiv.innerHTML = `
            <div class="msg-icon" style="width: 40px; height: 40px; border-radius: 50%; background: var(--primary); color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0;"><i class="fa-solid ${iconClass}"></i></div>
            <div class="msg-bubble" style="background: rgba(30, 41, 59, 0.8); padding: 15px 20px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.05); line-height: 1.5; font-size: 1rem;">${formattedText}</div>
        `;
        
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function sendChatMessage() {
        const msg = chatInput.value.trim();
        if(!msg) return;
        
        appendMessage('user', msg);
        chatInput.value = '';
        
        // Add loading bubble
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'message ai-message loading-msg';
        loadingDiv.style.display = 'flex';
        loadingDiv.style.gap = '15px';
        loadingDiv.style.maxWidth = '85%';
        loadingDiv.style.marginBottom = '15px';
        
        loadingDiv.innerHTML = `<div class="msg-icon" style="width: 40px; height: 40px; border-radius: 50%; background: var(--primary); color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0;"><i class="fa-solid fa-circle-notch fa-spin"></i></div><div class="msg-bubble" style="background: rgba(30, 41, 59, 0.8); padding: 15px 20px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.05);">Thinking...</div>`;
        chatHistory.appendChild(loadingDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
        
        fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: msg })
        })
        .then(res => res.json())
        .then(data => {
            loadingDiv.remove();
            if(data.error) {
                appendMessage('ai', `<span class="highlight-danger">Error: ${data.error}</span>`);
            } else {
                appendMessage('ai', data.reply);
            }
        })
        .catch(err => {
            loadingDiv.remove();
            appendMessage('ai', '<span class="highlight-danger">Network error connecting to AI.</span>');
        });
    }

    if (btnSendChat) {
        btnSendChat.addEventListener('click', sendChatMessage);
        chatInput.addEventListener('keypress', (e) => {
            if(e.key === 'Enter') sendChatMessage();
        });
    }

    const btnChatTranslate = document.getElementById('btn-chat-translate');
    const btnChatSpeak = document.getElementById('btn-chat-speak');
    const chatLanguageSelect = document.getElementById('chat-language-select');
    
    function getLastAIMessageElement() {
        const aiMessages = chatHistory.querySelectorAll('.ai-message .msg-bubble');
        if (aiMessages.length > 0) {
            return aiMessages[aiMessages.length - 1];
        }
        return null;
    }
    
    if(btnChatTranslate) {
        btnChatTranslate.addEventListener('click', () => {
            const lastMsgEl = getLastAIMessageElement();
            if(!lastMsgEl) return;
            const textToTranslate = lastMsgEl.innerText;
            const targetLang = chatLanguageSelect.options[chatLanguageSelect.selectedIndex].text;
            if(chatLanguageSelect.value === 'en-US') return;
            
            const originalBtn = btnChatTranslate.innerHTML;
            btnChatTranslate.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>...';
            btnChatTranslate.disabled = true;
            
            fetch('/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text_data: { t: textToTranslate }, target_language: targetLang })
            })
            .then(res => res.json())
            .then(data => {
                if(!data.error && data.t) {
                    lastMsgEl.innerText = data.t;
                } else {
                    alert("Translation failed");
                }
            })
            .finally(() => {
                btnChatTranslate.innerHTML = originalBtn;
                btnChatTranslate.disabled = false;
            });
        });
    }

    if(btnChatSpeak) {
        btnChatSpeak.addEventListener('click', () => {
            const lastMsgEl = getLastAIMessageElement();
            if(!lastMsgEl) return;
            const textToPlay = lastMsgEl.innerText;
            
            const originalText = btnChatSpeak.innerHTML;
            btnChatSpeak.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>...';
            btnChatSpeak.disabled = true;
            
            if (window.currentAudioPlayer) {
                window.currentAudioPlayer.pause();
                window.currentAudioPlayer.currentTime = 0;
            }
            
            fetch('/speak', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: textToPlay, lang: chatLanguageSelect.value })
            })
            .then(res => res.json())
            .then(data => {
                if(data.audio_base64) {
                    window.currentAudioPlayer = new Audio("data:audio/mp3;base64," + data.audio_base64);
                    window.currentAudioPlayer.play();
                } else {
                    alert("Audio Error: " + (data.error || "Unknown"));
                }
            })
            .catch(err => alert("Failed to generate audio."))
            .finally(() => {
                btnChatSpeak.innerHTML = originalText;
                btnChatSpeak.disabled = false;
            });
        });
    }

    // -----------------------------------------
    // Government Schemes Logic
    // -----------------------------------------
    const schemesForm = document.getElementById('schemes-form');
    const schemesLoading = document.getElementById('schemes-loading');
    const schemesResults = document.getElementById('schemes-results');
    const btnFindSchemes = document.getElementById('btn-find-schemes');

    if (schemesForm) {
        schemesForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const state = document.getElementById('scheme-state').value;
            const acres = document.getElementById('scheme-acres').value;
            const crop = document.getElementById('scheme-crop').value;
            const category = document.getElementById('scheme-category').value;
            
            schemesResults.innerHTML = '';
            schemesLoading.style.display = 'block';
            const originalBtn = btnFindSchemes.innerHTML;
            btnFindSchemes.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Searching...';
            btnFindSchemes.disabled = true;
            
            try {
                const res = await fetch('/api/schemes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ state, acres, crop, category })
                });
                const data = await res.json();
                
                schemesLoading.style.display = 'none';
                
                if (data.schemes && data.schemes.length > 0) {
                    data.schemes.forEach(scheme => {
                        const card = document.createElement('div');
                        card.className = 'info-card result-anim';
                        card.style.background = 'rgba(15, 23, 42, 0.6)';
                        card.style.border = '1px solid rgba(234, 179, 8, 0.3)';
                        card.style.position = 'relative';
                        card.style.overflow = 'hidden';
                        card.style.padding = '20px';
                        card.style.borderRadius = '12px';
                        
                        card.innerHTML = `
                            <div style="position: absolute; top: -15px; right: -15px; width: 60px; height: 60px; background: rgba(234,179,8,0.1); border-radius: 50%; display:flex; align-items:center; justify-content:center; color: #eab308; font-size: 1.2rem;">
                                <i class="fa-solid fa-percent"></i>
                            </div>
                            <h4 style="color: #fef08a; font-size: 1.1rem; margin-bottom: 8px; padding-right: 30px;">${scheme.name}</h4>
                            <span style="font-size: 0.75rem; background: rgba(234, 179, 8, 0.2); color: #fef08a; padding: 3px 8px; border-radius: 12px; font-weight: 600; text-transform: uppercase;">${scheme.provider}</span>
                            <div style="margin-top: 15px;">
                                <p style="font-size: 0.95rem; color: rgb(226, 232, 240); margin-bottom: 15px; line-height: 1.5;"><strong>Benefit:</strong> ${scheme.benefit}</p>
                                <p style="font-size: 0.9rem; color: var(--text-muted); background: rgba(255,255,255,0.02); padding: 10px; border-radius: 8px; border-left: 2px solid #eab308;"><i class="fa-solid fa-check" style="color: #eab308;"></i> <strong>Match (${scheme.match}):</strong> ${scheme.eligibility}</p>
                            </div>
                        `;
                        schemesResults.appendChild(card);
                    });
                } else {
                    schemesResults.innerHTML = `<div class="error-box" style="padding: 15px; background: rgba(239, 68, 68, 0.1); color: var(--danger); border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.3);">Could not find matching schemes. Please adjust your details.</div>`;
                }
            } catch (err) {
                schemesLoading.style.display = 'none';
                schemesResults.innerHTML = `<div class="error-box" style="padding: 15px; background: rgba(239, 68, 68, 0.1); color: var(--danger); border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.3);">Network Error. Make sure backend is running.</div>`;
            } finally {
                btnFindSchemes.innerHTML = originalBtn;
                btnFindSchemes.disabled = false;
            }
        });
    }

    // -----------------------------------------
    // User Authentication Logic
    // -----------------------------------------
    const authModal = document.getElementById('auth-modal');
    const openLogin = document.getElementById('open-login');
    const openSignup = document.getElementById('open-signup');
    const closeAuth = document.getElementById('close-auth');
    const authForm = document.getElementById('auth-form');
    const authSwitchLink = document.getElementById('auth-switch-link');
    const authSwitchText = document.getElementById('auth-switch-text');
    const nameGroup = document.getElementById('name-group');
    const authTitle = document.getElementById('auth-title');
    const authSubtitle = document.getElementById('auth-subtitle');
    const authSubmitBtn = document.getElementById('auth-submit-btn');
    const authError = document.getElementById('auth-error');
    
    const authButtonsDiv = document.getElementById('auth-buttons');
    const userProfileDisplay = document.getElementById('user-profile-display');
    const welcomeUserName = document.getElementById('welcome-user-name');
    const btnLogout = document.getElementById('btn-logout');
    const userAvatarImg = document.getElementById('user-avatar-img');

    let isLoginMode = true;

    // Check if already logged in
    const savedUser = localStorage.getItem('leafrise_user');
    if (savedUser) {
        showLoggedInState(savedUser);
    }

    function showLoggedInState(name) {
        if(authButtonsDiv) authButtonsDiv.style.display = 'none';
        if(userProfileDisplay) userProfileDisplay.style.display = 'flex';
        if(welcomeUserName) welcomeUserName.innerText = name;
        if(userAvatarImg) {
            userAvatarImg.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=22c55e&color=fff&rounded=true`;
            userAvatarImg.style.cursor = 'pointer';
        }
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            localStorage.removeItem('leafrise_user');
            localStorage.removeItem('leafrise_email');
            if(authButtonsDiv) authButtonsDiv.style.display = 'flex';
            if(userProfileDisplay) userProfileDisplay.style.display = 'none';
        });
    }

    function openModal(mode) {
        if(!authModal) return;
        authModal.style.display = 'flex';
        authError.style.display = 'none';
        isLoginMode = (mode === 'login');
        updateModalUI();
    }

    function updateModalUI() {
        if (isLoginMode) {
            authTitle.innerText = "Welcome Back";
            authSubtitle.innerText = "Login to save your crop history securely.";
            nameGroup.style.display = 'none';
            document.getElementById('auth-name').removeAttribute('required');
            authSubmitBtn.innerText = "Login";
            authSwitchText.innerText = "Don't have an account?";
            authSwitchLink.innerText = "Sign Up";
        } else {
            authTitle.innerText = "Create Account";
            authSubtitle.innerText = "Join LeafRise to track and save your farm data.";
            nameGroup.style.display = 'block';
            document.getElementById('auth-name').setAttribute('required', 'true');
            authSubmitBtn.innerText = "Sign Up";
            authSwitchText.innerText = "Already have an account?";
            authSwitchLink.innerText = "Login";
        }
    }

    if (openLogin) openLogin.addEventListener('click', () => openModal('login'));
    if (openSignup) openSignup.addEventListener('click', () => openModal('signup'));
    if (closeAuth) closeAuth.addEventListener('click', () => authModal.style.display = 'none');
    
    if (authSwitchLink) {
        authSwitchLink.addEventListener('click', (e) => {
            e.preventDefault();
            isLoginMode = !isLoginMode;
            updateModalUI();
        });
    }

    if (authForm) {
        authForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            authError.style.display = 'none';
            const originalBtnText = authSubmitBtn.innerText;
            authSubmitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Please wait...';
            authSubmitBtn.disabled = true;

            const email = document.getElementById('auth-email').value;
            const password = document.getElementById('auth-pass').value;
            const name = document.getElementById('auth-name').value;

            const endpoint = isLoginMode ? '/api/login' : '/api/signup';
            const payload = isLoginMode ? { email, password } : { name, email, password };

            try {
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();

                if (data.success) {
                    localStorage.setItem('leafrise_user', data.name);
                    if(data.email) localStorage.setItem('leafrise_email', data.email);
                    showLoggedInState(data.name);
                    authModal.style.display = 'none';
                    authForm.reset();
                } else {
                    authError.innerText = data.error || "Authentication failed.";
                    authError.style.display = 'block';
                }
            } catch (err) {
                authError.innerText = "Network error. Make sure backend is running.";
                authError.style.display = 'block';
            } finally {
                authSubmitBtn.innerText = isLoginMode ? 'Login' : 'Sign Up';
                authSubmitBtn.disabled = false;
            }
        });
    }
    // -----------------------------------------
    // Marketplace Logic
    // -----------------------------------------
    const marketplaceGrid = document.getElementById('marketplace-grid');
    const marketplaceLoading = document.getElementById('marketplace-loading');
    const marketplaceWarning = document.getElementById('marketplace-login-warning');
    const btnOpenListingModal = document.getElementById('btn-open-listing-modal');
    const listingModal = document.getElementById('listing-modal');
    const closeListingBtn = document.getElementById('close-listing');
    const listingForm = document.getElementById('listing-form');
    
    function updateMarketplaceAuthUI() {
        const user = localStorage.getItem('leafrise_user');
        if (user) {
            if(marketplaceWarning) marketplaceWarning.style.display = 'none';
            if(btnOpenListingModal) btnOpenListingModal.style.display = 'inline-block';
        } else {
            if(marketplaceWarning) marketplaceWarning.style.display = 'flex';
            if(btnOpenListingModal) btnOpenListingModal.style.display = 'none';
        }
    }
    
    document.querySelector('[data-section="marketplace"]')?.addEventListener('click', () => {
        updateMarketplaceAuthUI();
        loadMarketplaceListings();
    });

    async function loadMarketplaceListings() {
        if(!marketplaceGrid) return;
        marketplaceGrid.innerHTML = '';
        marketplaceLoading.style.display = 'block';
        try {
            const res = await fetch('/api/marketplace');
            const data = await res.json();
            marketplaceLoading.style.display = 'none';
            if (data.listings && data.listings.length > 0) {
                data.listings.forEach(item => {
                    const card = document.createElement('div');
                    card.className = 'info-card result-anim';
                    card.style.background = 'rgba(15, 23, 42, 0.6)';
                    card.style.border = '1px solid rgba(34, 197, 94, 0.3)';
                    card.style.borderRadius = '12px';
                    card.style.padding = '20px';
                    card.innerHTML = `
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 15px;">
                            <div>
                                <h4 style="color: #4ade80; font-size: 1.2rem; margin-bottom: 5px;">${item.crop_name}</h4>
                                <span style="font-size: 0.8rem; color: var(--text-muted);"><i class="fa-solid fa-user"></i> Seller: <b style="color: white;">${item.farmer_name}</b></span>
                            </div>
                            <span style="background: rgba(34,197,94,0.15); color: #4ade80; padding: 5px 12px; border-radius: 8px; font-weight: bold; font-size: 0.95rem;">${item.price}</span>
                        </div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                            <div style="background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px;">
                                <div style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 3px;">Quantity</div>
                                <div style="font-size: 1rem; color: white; font-weight: 500;">${item.quantity}</div>
                            </div>
                            <div style="background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px;">
                                <div style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 3px;">Location</div>
                                <div style="font-size: 1rem; color: white; font-weight: 500;">${item.location}</div>
                            </div>
                        </div>
                        <button onclick="this.innerHTML='<i class=\\'fa-solid fa-phone-volume\\'></i> <span>${item.contact}</span>'; this.style.background='rgba(34,197,94,0.2)'; this.style.color='#fff';" style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; background: rgba(34,197,94,0.1); border: 1px solid rgba(34,197,94,0.3); color: #4ade80; cursor: pointer; padding: 12px; border-radius: 8px; font-weight: 500; transition: all 0.3s;"><i class="fa-solid fa-phone"></i> Contact Seller</button>
                    `;
                    marketplaceGrid.appendChild(card);
                });
            } else {
                marketplaceGrid.innerHTML = `<div style="grid-column: 1/-1; padding: 30px; text-align: center; color: var(--text-muted); background: rgba(0,0,0,0.2); border-radius: 12px; border: 1px dashed rgba(255,255,255,0.05);">No crops listed currently. Be the first to list!</div>`;
            }
        } catch (err) {
            marketplaceLoading.style.display = 'none';
            marketplaceGrid.innerHTML = `<div class="error-box" style="padding: 15px; background: rgba(239, 68, 68, 0.1); color: var(--danger); border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.3);">Network Error loading marketplace.</div>`;
        }
    }

    if(btnOpenListingModal) {
        btnOpenListingModal.addEventListener('click', () => {
            listingModal.style.display = 'flex';
        });
    }
    if(closeListingBtn) {
        closeListingBtn.addEventListener('click', () => {
            listingModal.style.display = 'none';
        });
    }

    if (listingForm) {
        listingForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-submit-listing');
            const orig = btn.innerText;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Posting...';
            btn.disabled = true;

            const payload = {
                farmer_name: localStorage.getItem('leafrise_user') || 'Unknown',
                crop_name: document.getElementById('list-crop').value,
                quantity: document.getElementById('list-qty').value,
                price: document.getElementById('list-price').value,
                location: document.getElementById('list-location').value,
                contact: document.getElementById('list-contact').value
            };

            try {
                const res = await fetch('/api/marketplace/add', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if(data.success) {
                    listingForm.reset();
                    listingModal.style.display = 'none';
                    loadMarketplaceListings(); // Refresh grid instantly
                } else {
                    alert("Error posting listing: " + (data.error || "Unknown"));
                }
            } catch (err) {
                alert("Network error.");
            } finally {
                btn.innerText = orig;
                btn.disabled = false;
            }
        });
    }

    // -----------------------------------------
    // User Profile Logic
    // -----------------------------------------
    const profileModal = document.getElementById('profile-modal');
    const closeProfileBtn = document.getElementById('close-profile');
    
    if(userAvatarImg) {
        userAvatarImg.addEventListener('click', () => {
            if(!profileModal) return;
            const uName = localStorage.getItem('leafrise_user') || 'Unknown User';
            const uEmail = localStorage.getItem('leafrise_email') || 'No email saved';
            
            document.getElementById('profile-modal-name').innerText = uName;
            document.getElementById('profile-modal-email').innerText = uEmail;
            document.getElementById('profile-modal-avatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(uName)}&background=0ea5e9&color=fff&rounded=true&size=128`;
            
            const historyContainer = document.getElementById('profile-scan-history');
            historyContainer.innerHTML = '';
            
            try {
                const history = JSON.parse(localStorage.getItem('leafrise_history') || '[]');
                if(history.length === 0) {
                    historyContainer.innerHTML = '<div style="text-align:center; color: var(--text-muted); padding: 15px; background: rgba(0,0,0,0.2); border-radius: 8px;">No crop scans yet. Go to Disease Detection!</div>';
                } else {
                    history.forEach(item => {
                        const isHealthy = item.disease.toLowerCase().includes('healthy') || item.disease.toLowerCase().includes('none');
                        const colorStr = isHealthy ? '#4ade80' : '#ef4444';
                        historyContainer.innerHTML += `
                            <div style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255,255,255,0.05); padding: 12px 15px; border-radius: 8px; display: flex; flex-direction: column; gap: 5px; animation: floatUp 0.3s ease-out forwards;">
                                <div style="display: flex; justify-content: space-between; align-items: center;">
                                    <span style="font-weight: 600; font-size: 0.95rem; color: white;">${item.plant}</span>
                                    <span style="font-size: 0.75rem; color: var(--text-muted);"><i class="fa-regular fa-calendar"></i> ${item.date}</span>
                                </div>
                                <div style="font-size: 0.85rem; color: ${colorStr};"><i class="fa-solid fa-virus"></i> Prediction: ${item.disease}</div>
                            </div>
                        `;
                    });
                }
            } catch(e) {}
            
            profileModal.style.display = 'flex';
        });
    }
    
    if(closeProfileBtn) {
        closeProfileBtn.addEventListener('click', () => {
            profileModal.style.display = 'none';
        });
    }
    
    // -----------------------------------------
    // ROI Calculator Logic
    // -----------------------------------------
    const roiForm = document.getElementById('roi-form');
    if(roiForm) {
        roiForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-roi');
            const orig = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Calculating...';
            btn.disabled = true;

            const crop = document.getElementById('roi-crop').value;
            const acres = document.getElementById('roi-acres').value;
            
            try {
                const res = await fetch('/api/calculate_roi', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ crop, acres })
                });
                const data = await res.json();
                
                if(data.error) {
                    alert('Error: ' + data.error);
                } else {
                    document.getElementById('roi-results').style.display = 'block';
                    document.getElementById('roi-results').style.animation = 'floatUp 0.5s ease-out';
                    
                    document.getElementById('roi-profit').innerText = data.net_profit;
                    document.getElementById('roi-yield').innerText = data.expected_yield;
                    document.getElementById('roi-mandi').innerText = data.mandi_price;
                    document.getElementById('roi-cost').innerText = data.seed_cost;
                    document.getElementById('roi-percent').innerText = '(' + data.roi_percentage + ')';
                    document.getElementById('roi-water').innerText = data.water_usage;
                    document.getElementById('roi-tip').innerText = data.tip || "Optimize your fertilizer usage for best results.";
                }
            } catch (err) {
                alert('Network Error connecting to AI.');
            } finally {
                btn.innerHTML = orig;
                btn.disabled = false;
            }
        });
    }

    // -----------------------------------------
    // PDF Export Logic
    // -----------------------------------------
    const btnExportDisease = document.getElementById('btn-export-disease');
    if(btnExportDisease) {
        btnExportDisease.addEventListener('click', () => {
            const orgBtn = btnExportDisease.innerHTML;
            btnExportDisease.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            const element = document.getElementById('result-content');
            
            const opt = {
              margin:       10,
              filename:     'LeafRise_Crop_Health_Report.pdf',
              image:        { type: 'jpeg', quality: 0.98 },
              html2canvas:  { scale: 2, useCORS: true },
              jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };
            
            html2pdf().set(opt).from(element).save().then(() => {
                btnExportDisease.innerHTML = orgBtn;
            });
        });
    }

    const btnExportRoi = document.getElementById('btn-export-roi');
    if(btnExportRoi) {
        btnExportRoi.addEventListener('click', () => {
            const orgBtn = btnExportRoi.innerHTML;
            btnExportRoi.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Exporting...';
            // We want to export the whole ROI section data
            const element = document.getElementById('roi-results');
            
            const opt = {
              margin:       10,
              filename:     'LeafRise_Financial_ROI_Report.pdf',
              image:        { type: 'jpeg', quality: 0.98 },
              html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#0f172a' },
              jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
            };

            // Temporarily hide the button itself during export so it doesn't show in the PDF
            btnExportRoi.style.display = 'none';
            
            html2pdf().set(opt).from(element).save().then(() => {
                btnExportRoi.style.display = 'block';
                btnExportRoi.innerHTML = orgBtn;
            });
        });
    }

});
