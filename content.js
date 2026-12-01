console.log("Tracklete Erg Enhancer extension is running!"); 

let lastProcessedEventId = null;

function getAthleteSettings() {
    return {
        watts2k: parseFloat(localStorage.getItem('erg_enhancer_2k_watts')) || 350,
        z1: parseFloat(localStorage.getItem('erg_enhancer_z1')) || 55,
        z2: parseFloat(localStorage.getItem('erg_enhancer_z2')) || 65,
        z3: parseFloat(localStorage.getItem('erg_enhancer_z3')) || 75,
        z4: parseFloat(localStorage.getItem('erg_enhancer_z4')) || 88,
        z5: parseFloat(localStorage.getItem('erg_enhancer_z5')) || 105
    };
}

function saveAthleteSettings(watts, z1, z2, z3, z4, z5) {
    localStorage.setItem('erg_enhancer_2k_watts', watts);
    localStorage.setItem('erg_enhancer_z1', z1);
    localStorage.setItem('erg_enhancer_z2', z2);
    localStorage.setItem('erg_enhancer_z3', z3);
    localStorage.setItem('erg_enhancer_z4', z4);
    localStorage.setItem('erg_enhancer_z5', z5);
}

function calculatePowerLoad(strokeData, settings) {
    const z1Max = settings.watts2k * (settings.z1 / 100);
    const z2Max = settings.watts2k * (settings.z2 / 100);
    const z3Max = settings.watts2k * (settings.z3 / 100);
    const z4Max = settings.watts2k * (settings.z4 / 100);
    const z5Max = settings.watts2k * (settings.z5 / 100);

    let zoneSeconds = { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0, z6: 0 };

    for (let i = 0; i < strokeData.length; i++) {
        const stroke = strokeData[i];
        let duration = 1;
        if (i > 0) {
            duration = stroke.time - strokeData[i - 1].time;
            if (duration <= 0 || duration > 5) duration = 1;
        }

        const p = stroke.watts;
        if (p < z1Max) zoneSeconds.z1 += duration;
        else if (p < z2Max) zoneSeconds.z2 += duration;
        else if (p < z3Max) zoneSeconds.z3 += duration;
        else if (p < z4Max) zoneSeconds.z4 += duration;
        else if (p < z5Max) zoneSeconds.z5 += duration;
        else zoneSeconds.z6 += duration;
    }

    const zoneMinutes = {
        z1: zoneSeconds.z1 / 60,
        z2: zoneSeconds.z2 / 60,
        z3: zoneSeconds.z3 / 60,
        z4: zoneSeconds.z4 / 60,
        z5: zoneSeconds.z5 / 60,
        z6: zoneSeconds.z6 / 60
    };

    const factors = { z1: 0.9, z2: 1.0, z3: 1.35, z4: 2.1, z5: 5.0, z6: 9.0 };

    const powerLoad = (
        (zoneMinutes.z1 * factors.z1) +
        (zoneMinutes.z2 * factors.z2) +
        (zoneMinutes.z3 * factors.z3) +
        (zoneMinutes.z4 * factors.z4) +
        (zoneMinutes.z5 * factors.z5) +
        (zoneMinutes.z6 * factors.z6)
    );

    return {
        zoneMinutes,
        totalLoad: Math.round(powerLoad * 10) / 10
    };
}

function setupEventUI(strokeData) {
    cleanupUI();

    const settings = getAthleteSettings();
    const loadResult = calculatePowerLoad(strokeData, settings);

    injectSummaryColumn(loadResult.totalLoad);

    const toolbar = document.createElement('div');
    toolbar.id = 'erg-toolbar-wrapper';
    toolbar.style.cssText = `
        position: fixed; bottom: 20px; right: 20px; z-index: 9998; 
        display: flex; gap: 10px; align-items: center; font-family: sans-serif;
    `;

    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'erg-toggle-btn';
    toggleBtn.innerText = `View Concept2 Graph (Power Load: ${loadResult.totalLoad})`;
    toggleBtn.style.cssText = `
        padding: 12px 20px; background: #007bff; color: white; 
        border: none; border-radius: 8px; cursor: pointer; 
        font-weight: 600; box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        transition: background 0.2s; font-size: 14px;
    `;
    toggleBtn.onmouseover = () => toggleBtn.style.background = '#0056b3';
    toggleBtn.onmouseout = () => toggleBtn.style.background = '#007bff';

    toolbar.appendChild(toggleBtn);
    document.body.appendChild(toolbar);

    const container = document.createElement('div');
    container.id = 'erg-enhancer-container';
    container.style.cssText = `
        position: fixed; top: 10%; left: 10%; width: 80%; height: 70%;
        background: white; z-index: 9999; border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5); padding: 20px;
        display: none; flex-direction: column;
    `;
    
    const header = document.createElement('div');
    header.style.cssText = "display: flex; justify-content: space-between; margin-bottom: 10px;";
    header.innerHTML = `
        <h2 style="margin: 0; font-family: sans-serif; font-size: 18px; color: #333;">Concept2 High-Res Stroke Data & Power Load</h2>
        <button id="close-erg-graph" style="cursor: pointer; padding: 5px 15px; background: #ff4444; color: white; border: none; border-radius: 5px; font-weight: bold;">Close</button>
    `;

    const statsBar = document.createElement('div');
    statsBar.style.cssText = "margin-bottom: 10px; font-family: sans-serif; font-size: 14px; background: #f8f9fa; padding: 10px; border-radius: 6px; color: #555;";
    statsBar.innerHTML = `
        <span style="font-weight: 600;">Power Load Score:</span> <span style="color: #007bff; font-weight: bold;">${loadResult.totalLoad}</span> | 
        <span style="font-weight: 600;">Zone Breakdown (mins):</span> 
        T1: ${loadResult.zoneMinutes.z1.toFixed(1)}m | 
        T2: ${loadResult.zoneMinutes.z2.toFixed(1)}m | 
        T3: ${loadResult.zoneMinutes.z3.toFixed(1)}m | 
        T4: ${loadResult.zoneMinutes.z4.toFixed(1)}m | 
        T5: ${loadResult.zoneMinutes.z5.toFixed(1)}m | 
        T6: ${loadResult.zoneMinutes.z6.toFixed(1)}m
    `;

    const canvasWrapper = document.createElement('div');
    canvasWrapper.style.cssText = "flex-grow: 1; position: relative;";
    canvasWrapper.innerHTML = '<canvas id="ergChart"></canvas>';

    container.appendChild(header);
    container.appendChild(statsBar);
    container.appendChild(canvasWrapper);
    document.body.appendChild(container);

    drawGraph(strokeData, settings);

    toggleBtn.addEventListener('click', () => {
        container.style.display = container.style.display === 'none' ? 'flex' : 'none';
    });
    
    document.getElementById('close-erg-graph').addEventListener('click', () => {
        container.style.display = 'none';
    });
}

function injectSummaryColumn(powerLoadScore) {
    if (document.getElementById('power-load-header-injected')) return;

    const tables = document.querySelectorAll('table');
    let targetTable = null;
    
    for (let table of tables) {
        if (table.textContent.includes('T2min')) {
            targetTable = table;
            break;
        }
    }

    if (targetTable) {
        const theadTr = targetTable.querySelector('thead tr') || targetTable.querySelector('tr');
        if (theadTr) {
            const powerTh = document.createElement(theadTr.children[0].tagName); 
            powerTh.id = 'power-load-header-injected';
            powerTh.innerText = 'Power Load';
            powerTh.style.cssText = "padding-left: 15px; font-weight: inherit; color: inherit; text-align: left;";
            theadTr.appendChild(powerTh);
        }

        const tbodyTrs = targetTable.querySelectorAll('tbody tr');
        tbodyTrs.forEach(tr => {
            if (!tr.querySelector('.injected-power-load-val')) {
                const powerTd = document.createElement('td');
                powerTd.className = 'injected-power-load-val';
                powerTd.innerText = powerLoadScore;
                powerTd.style.cssText = "padding-left: 15px; color: #008080; font-weight: normal; font-size: inherit;";
                tr.appendChild(powerTd);
            }
        });
    }
}

const zoneBackgroundPlugin = {
    id: 'zoneBackgroundPlugin',
    beforeDraw: (chart, args, options) => {
        const { ctx, chartArea: { top, bottom, left, right }, scales: { y } } = chart;
        const settings = options.settings || { watts2k: 350, z1: 55, z2: 65, z3: 75, z4: 88, z5: 105 };
        const watts2k = settings.watts2k;

        const zones = [
            { max: watts2k * (settings.z1 / 100), color: 'rgba(128, 128, 128, 0.08)' }, 
            { max: watts2k * (settings.z2 / 100), color: 'rgba(54, 162, 235, 0.08)' }, 
            { max: watts2k * (settings.z3 / 100), color: 'rgba(40, 167, 69, 0.08)' },  
            { max: watts2k * (settings.z4 / 100), color: 'rgba(255, 193, 7, 0.08)' },  
            { max: watts2k * (settings.z5 / 100), color: 'rgba(220, 53, 69, 0.08)' },  
            { max: 9999,                          color: 'rgba(111, 66, 193, 0.08)' }  
        ];

        let prevY = bottom;
        ctx.save();
        zones.forEach(zone => {
            let targetY = y.getPixelForValue(zone.max);
            if (targetY < top) targetY = top;
            if (targetY > bottom) targetY = bottom;

            ctx.fillStyle = zone.color;
            ctx.fillRect(left, targetY, right - left, prevY - targetY);
            prevY = targetY;
        });
        ctx.restore();
    }
};

function drawGraph(strokeData, settings) {
    const ctx = document.getElementById('ergChart').getContext('2d');
    const labels = strokeData.map(s => s.stroke);
    const watts = strokeData.map(s => s.watts);
    const rates = strokeData.map(s => s.strokeRate);

    new window.Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Power (Watts)',
                    data: watts,
                    borderColor: 'rgba(54, 162, 235, 1)',
                    backgroundColor: 'rgba(54, 162, 235, 0.1)',
                    yAxisID: 'y',
                    tension: 0.3,
                    pointRadius: 0
                },
                {
                    label: 'Stroke Rate (SPM)',
                    data: rates,
                    borderColor: 'rgba(255, 99, 132, 1)',
                    yAxisID: 'y1',
                    tension: 0.3,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                y: { 
                    type: 'linear', display: true, position: 'left', 
                    beginAtZero: true, grace: '10%', 
                    title: { display: true, text: 'Watts' } 
                },
                y1: { 
                    type: 'linear', display: true, position: 'right', 
                    beginAtZero: true, grace: '10%', 
                    title: { display: true, text: 'Stroke Rate' }, 
                    grid: { drawOnChartArea: false } 
                }
            },
            plugins: {
                zoneBackgroundPlugin: { settings: settings }
            }
        },
        plugins: [zoneBackgroundPlugin]
    });
}

function checkProfilePage() {
    // Purge old versions, but intentionally skip 'tracklete-power-settings-row' 
    // so it doesn't get destroyed and lose input focus every second.
    ['erg-enhancer-profile-card', 'erg-profile-stats-card', 'erg-profile-native-card'].forEach(id => {
        const ghost = document.getElementById(id);
        if (ghost) ghost.remove();
    });

    const hash = window.location.hash;
    if (hash.includes('profile') || hash.includes('settings') || hash.includes('ergo-scores')) {
        
        const allDivs = document.querySelectorAll('div');
        let mainLeftCard = null;
        
        for (let div of allDivs) {
            if (div.textContent.includes('Member since') && div.textContent.includes('Heart rate zones')) {
                if (!mainLeftCard || div.textContent.length < mainLeftCard.textContent.length) {
                    mainLeftCard = div;
                }
            }
        }

        if (mainLeftCard && !document.getElementById('tracklete-power-settings-row')) {
            const settings = getAthleteSettings();
            
            const powerBlock = document.createElement('div');
            powerBlock.id = 'tracklete-power-settings-row';
            powerBlock.style.cssText = "margin-top: 15px; padding-top: 15px; border-top: 1px solid #e5e7eb; width: 100%; font-family: inherit;";
            
            // Replaced static text with input fields styled to blend seamlessly
            powerBlock.innerHTML = `
                <div style="font-weight: 600; margin-bottom: 8px; color: #374151; font-size: 14px;">Power Zones & 2k Baseline</div>
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                    <span style="font-size: 13px; color: #4b5563;">Baseline 2k Watts:</span>
                    <input type="number" id="native-2k-input" value="${settings.watts2k}" style="width: 70px; padding: 4px 8px; border: 1px solid #d1d5db; border-radius: 4px; font-size: 13px; color: #374151; outline: none;" />
                    <button id="native-save-btn" style="padding: 5px 12px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 600;">Save</button>
                    <span id="native-save-status" style="color: #059669; display: none; font-weight: 500; font-size: 13px;">Saved</span>
                </div>
                <div style="font-size: 12px; color: #6b7280; display: flex; align-items: center; flex-wrap: wrap; gap: 4px;">
                    T1(&lt;<input type="number" id="z1-input" value="${settings.z1}" style="width: 38px; padding: 2px; border: 1px solid #ccc; border-radius: 3px; font-size: 11px; text-align: center; outline: none;">%) | 
                    T2(-<input type="number" id="z2-input" value="${settings.z2}" style="width: 38px; padding: 2px; border: 1px solid #ccc; border-radius: 3px; font-size: 11px; text-align: center; outline: none;">%) | 
                    T3(-<input type="number" id="z3-input" value="${settings.z3}" style="width: 38px; padding: 2px; border: 1px solid #ccc; border-radius: 3px; font-size: 11px; text-align: center; outline: none;">%) | 
                    T4(-<input type="number" id="z4-input" value="${settings.z4}" style="width: 38px; padding: 2px; border: 1px solid #ccc; border-radius: 3px; font-size: 11px; text-align: center; outline: none;">%) | 
                    T5(-<input type="number" id="z5-input" value="${settings.z5}" style="width: 38px; padding: 2px; border: 1px solid #ccc; border-radius: 3px; font-size: 11px; text-align: center; outline: none;">%) | 
                    T6(&gt;<span id="z6-display">${settings.z5}</span>%)
                </div>
            `;

            mainLeftCard.appendChild(powerBlock);
            
            // Ensure T6 lower limit updates visually when T5 is typed
            document.getElementById('z5-input').addEventListener('input', (e) => {
                document.getElementById('z6-display').innerText = e.target.value;
            });

            document.getElementById('native-save-btn').addEventListener('click', () => {
                const w = parseFloat(document.getElementById('native-2k-input').value) || 350;
                const z1 = parseFloat(document.getElementById('z1-input').value) || 55;
                const z2 = parseFloat(document.getElementById('z2-input').value) || 65;
                const z3 = parseFloat(document.getElementById('z3-input').value) || 75;
                const z4 = parseFloat(document.getElementById('z4-input').value) || 88;
                const z5 = parseFloat(document.getElementById('z5-input').value) || 105;
                
                saveAthleteSettings(w, z1, z2, z3, z4, z5);
                
                const status = document.getElementById('native-save-status');
                status.style.display = 'inline';
                setTimeout(() => status.style.display = 'none', 2000);
            });
        }
    }
}

function parseConcept2CSV(csvText) {
    const lines = csvText.trim().split('\n');
    const parsedData = [];
    for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(',');
        if (row.length >= 7) {
            parsedData.push({
                stroke: parseInt(row[0]),
                time: parseFloat(row[1]),
                distance: parseFloat(row[2]),
                watts: parseFloat(row[4]),
                strokeRate: parseFloat(row[6])
            });
        }
    }
    return parsedData;
}

async function checkTrackletePage() {
    const url = window.location.href;

    checkProfilePage();

    const match = url.match(/crew\/(\d+)\/event\/(\d+)/);
    
    if (match) {
        const eventId = match[2];
        if (lastProcessedEventId === eventId) return;
        lastProcessedEventId = eventId;

        const crewId = match[1];
        const credsRaw = localStorage.getItem('ls.credentials');
        if (!credsRaw) return;

        let token = "";
        let myUserId = null;
        try {
            const creds = JSON.parse(credsRaw);
            token = creds.access_token;
            myUserId = creds.user_id || creds.id || (creds.user && creds.user.id) || null;
        } catch (e) {
            return;
        }

        try {
            const response = await fetch(`https://rowing.tracklete.io/api/crews/${crewId}/events/${eventId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Token token=${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const eventData = await response.json();
                const attendees = Array.isArray(eventData.attendees) ? eventData.attendees : [];

                // Match your own Tracklete user ID first; fall back to the first attendee with Concept2 data
                const attendee =
                    (myUserId != null
                        ? attendees.find(a =>
                            (a.user_id === myUserId || (a.user && a.user.id === myUserId)) &&
                            a.erg_track &&
                            a.erg_track.result
                        )
                        : null) ||
                    attendees.find(a => a.erg_track && a.erg_track.result);

                if (attendee && attendee.erg_track && attendee.erg_track.result) {
                    const concept2Id = attendee.erg_track.result.id;
                    const concept2UserId = attendee.erg_track.result.user_id;

                    chrome.runtime.sendMessage(
                        { action: "fetchConcept2Data", concept2Id, concept2UserId },
                        (bgResponse) => {
                            if (chrome.runtime.lastError) {
                                console.error("Extension messaging error:", chrome.runtime.lastError.message);
                                lastProcessedEventId = null;
                                return;
                            }
                            if (bgResponse && bgResponse.success) {
                                const strokeData = parseConcept2CSV(bgResponse.data);
                                setupEventUI(strokeData);
                            } else {
                                console.error("Concept2 fetch failed:", bgResponse?.error);
                            }
                        }
                    );
                } else {
                    cleanupUI();
                    lastProcessedEventId = null;
                }
            }
        } catch (error) {
            console.error("API error:", error);
            lastProcessedEventId = null;
        }
    } else {
        lastProcessedEventId = null;
        cleanupUI();
    }
}

function cleanupUI() {
    const oldContainer = document.getElementById('erg-enhancer-container');
    if (oldContainer) oldContainer.remove();
    const oldToolbar = document.getElementById('erg-toolbar-wrapper');
    if (oldToolbar) oldToolbar.remove();
}

checkTrackletePage();
setInterval(checkTrackletePage, 1000);