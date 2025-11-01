// 전역 변수
let allWaferData = [];
let filteredWaferData = [];
let distributionChart = null;
let lotPieCharts = {}; // Lot별 원형 차트 저장

// 불량 유형 정의
const failureTypes = ['none', 'Center', 'Donut', 'Edge-Loc', 'Edge-Ring', 'Loc', 'Random', 'Scratch', 'Near-full'];

// 샘플 파일 경로 매핑
const sampleFileMap = {
    'none': 'wm_none_sample.json',
    'Center': 'wm_center_sample.json',
    'Donut': 'wm_donut_sample.json',
    'Edge-Loc': 'wm_edge_loc_sample.json',
    'Edge-Ring': 'wm_edge_ring_sample.json',
    'Loc': 'wm_loc_sample.json',
    'Random': 'wm_random_sample.json',
    'Scratch': 'wm_scratch_sample.json',
    'Near-full': 'wm_near_full_sample.json'
};

// 데이터 로드
async function loadWaferData() {
    const loadedData = [];
    
    // Lot 이름 생성 (예: lot1, lot2, lot3, lot4)
    const lotNames = ['lot1', 'lot2', 'lot3', 'lot4'];
    
    for (const [failureType, filename] of Object.entries(sampleFileMap)) {
        try {
            const response = await fetch(filename);
            const defectPoints = await response.json();
            
            // 각 샘플 파일에서 여러 웨이퍼 생성
            // Lot별로 웨이퍼를 분산하여 생성 (실제 데이터셋 시뮬레이션)
            const waferCount = failureType === 'none' ? 3 : 5; // 정상은 3개, 불량은 5개씩
            
            for (let i = 0; i < waferCount; i++) {
                // 각 웨이퍼를 랜덤하게 다른 lot에 할당
                const lotIndex = i % lotNames.length;
                const lotName = lotNames[lotIndex];
                
                loadedData.push({
                    id: `${failureType}_${lotName}_${i}`,
                    failureType: failureType,
                    lotName: lotName,
                    waferMap: convertDefectPointsToMap(defectPoints)
                });
            }
        } catch (error) {
            console.error(`Failed to load ${filename}:`, error);
        }
    }
    
    allWaferData = loadedData;
    filteredWaferData = [...allWaferData];
    return loadedData;
}

// 좌표 배열을 2D 맵으로 변환 (웨이퍼 크기: 60x60)
function convertDefectPointsToMap(defectPoints) {
    const mapSize = 60;
    const map = Array(mapSize).fill(null).map(() => Array(mapSize).fill(0));
    
    defectPoints.forEach(point => {
        if (point.x < mapSize && point.y < mapSize) {
            map[point.y][point.x] = 1; // 불량 위치는 1
        }
    });
    
    return map;
}

// 통계 업데이트
function updateStatistics() {
    const total = filteredWaferData.length;
    const normal = filteredWaferData.filter(w => w.failureType === 'none').length;
    const defect = total - normal;
    
    document.getElementById('totalCount').textContent = total;
    document.getElementById('normalCount').textContent = normal;
    document.getElementById('defectCount').textContent = defect;
    
    // 차트 업데이트
    updateChart();
}

// 차트 업데이트
function updateChart() {
    const typeCounts = {};
    failureTypes.forEach(type => {
        typeCounts[type] = filteredWaferData.filter(w => w.failureType === type).length;
    });
    
    const labels = failureTypes;
    const data = labels.map(type => typeCounts[type]);
    
    const colors = [
        '#4CAF50', // none (녹색)
        '#F44336', // Center (빨강)
        '#FF9800', // Donut (주황)
        '#9C27B0', // Edge-Loc (보라)
        '#E91E63', // Edge-Ring (분홍)
        '#2196F3', // Loc (파랑)
        '#00BCD4', // Random (청록)
        '#FF5722', // Scratch (진한 주황)
        '#607D8B'  // Near-full (회색)
    ];
    
    if (distributionChart) {
        distributionChart.data.labels = labels;
        distributionChart.data.datasets[0].data = data;
        distributionChart.data.datasets[0].backgroundColor = colors;
        distributionChart.update();
    } else {
        const ctx = document.getElementById('distributionChart').getContext('2d');
        distributionChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: '웨이퍼 개수',
                    data: data,
                    backgroundColor: colors,
                    borderColor: colors.map(c => c.replace('0.8', '1')),
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    title: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `${context.label}: ${context.parsed.y}개`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: '불량 유형',
                            font: {
                                size: 14,
                                weight: 'bold'
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: '웨이퍼 개수',
                            font: {
                                size: 14,
                                weight: 'bold'
                            }
                        },
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }
}

// Lot별 불량 유형 분포 차트 업데이트 (원형 차트)
function updateLotDistributionChart() {
    // 모든 lot 이름 수집
    const allLotNames = [...new Set(allWaferData.map(w => w.lotName))].sort();
    
    // lotName 필터가 적용되어 있으면 필터링된 데이터 기준으로 차트 생성
    const lotSelect = document.getElementById('lotNameFilter');
    const selectedLot = lotSelect ? lotSelect.value : 'All';
    
    // 필터링된 데이터에서 lot 정보 추출
    const dataToUse = selectedLot === 'All' ? allWaferData : filteredWaferData;
    const lotsToShow = selectedLot === 'All' ? allLotNames : [selectedLot];
    
    // 원형 차트 컨테이너
    const container = document.getElementById('lotPieChartsGrid');
    container.innerHTML = '';
    
    const colors = [
        '#4CAF50', // none (녹색)
        '#F44336', // Center (빨강)
        '#FF9800', // Donut (주황)
        '#9C27B0', // Edge-Loc (보라)
        '#E91E63', // Edge-Ring (분홍)
        '#2196F3', // Loc (파랑)
        '#00BCD4', // Random (청록)
        '#FF5722', // Scratch (진한 주황)
        '#607D8B'  // Near-full (회색)
    ];
    
    // 각 Lot별로 원형 차트 생성
    lotsToShow.forEach(lotName => {
        // Lot별 차트 컨테이너 생성
        const chartWrapper = document.createElement('div');
        chartWrapper.className = 'pie-chart-wrapper';
        
        const chartTitle = document.createElement('h3');
        chartTitle.textContent = lotName;
        chartTitle.className = 'pie-chart-title';
        chartWrapper.appendChild(chartTitle);
        
        const canvasContainer = document.createElement('div');
        canvasContainer.className = 'pie-chart-container';
        
        const canvas = document.createElement('canvas');
        canvas.id = `lotChart_${lotName}`;
        canvasContainer.appendChild(canvas);
        
        chartWrapper.appendChild(canvasContainer);
        container.appendChild(chartWrapper);
        
        // Lot별 failureType별 개수 계산
        const lotData = failureTypes.map(type => {
            return dataToUse.filter(w => w.lotName === lotName && w.failureType === type).length;
        });
        
        // 0이 아닌 데이터만 필터링
        const labels = [];
        const data = [];
        const chartColors = [];
        
        failureTypes.forEach((type, index) => {
            if (lotData[index] > 0) {
                labels.push(type);
                data.push(lotData[index]);
                chartColors.push(colors[index]);
            }
        });
        
        // 기존 차트가 있으면 제거
        if (lotPieCharts[lotName]) {
            lotPieCharts[lotName].destroy();
        }
        
        // 새로운 원형 차트 생성
        const ctx = canvas.getContext('2d');
        lotPieCharts[lotName] = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: chartColors,
                    borderColor: '#ffffff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom',
                        labels: {
                            padding: 10,
                            font: {
                                size: 11
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.parsed || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return `${label}: ${value}개 (${percentage}%)`;
                            }
                        }
                    },
                    title: {
                        display: false
                    }
                }
            }
        });
    });
}

// 웨이퍼 맵 그리기 (썸네일)
function drawWaferThumbnail(canvas, waferMap, failureType) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 5;
    
    // 배경 (흰색 원)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // 웨이퍼 테두리
    ctx.strokeStyle = '#CCCCCC';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 불량 위치 표시
    const mapSize = waferMap.length;
    const cellSize = (radius * 2) / mapSize;
    
    ctx.fillStyle = failureType === 'none' ? '#4CAF50' : '#F44336';
    
    for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
            if (waferMap[y][x] === 1) {
                // 원 좌표계로 변환
                const cellX = x - mapSize / 2;
                const cellY = y - mapSize / 2;
                const distance = Math.sqrt(cellX * cellX + cellY * cellY);
                
                // 원 내부에 있는지 확인
                if (distance <= mapSize / 2) {
                    const drawX = centerX + cellX * cellSize;
                    const drawY = centerY + cellY * cellSize;
                    ctx.fillRect(drawX - cellSize/2, drawY - cellSize/2, cellSize, cellSize);
                }
            }
        }
    }
}

// 웨이퍼 그리드 업데이트
function updateWaferGrid() {
    const grid = document.getElementById('waferGrid');
    grid.innerHTML = '';
    
    if (filteredWaferData.length === 0) {
        grid.innerHTML = '<div class="loading">필터 조건에 맞는 웨이퍼가 없습니다.</div>';
        return;
    }
    
    filteredWaferData.forEach(wafer => {
        const item = document.createElement('div');
        item.className = 'wafer-item';
        
        const canvas = document.createElement('canvas');
        canvas.width = 120;
        canvas.height = 120;
        canvas.dataset.waferId = wafer.id;
        
        drawWaferThumbnail(canvas, wafer.waferMap, wafer.failureType);
        
        const label = document.createElement('div');
        label.className = 'wafer-label';
        label.textContent = wafer.failureType;
        
        item.appendChild(canvas);
        item.appendChild(label);
        
        // 클릭 이벤트
        item.addEventListener('click', () => showWaferDetail(wafer));
        
        grid.appendChild(item);
    });
}

// 웨이퍼 상세 정보 표시
function showWaferDetail(wafer) {
    const modal = document.getElementById('waferModal');
    const canvas = document.getElementById('waferDetailCanvas');
    const failureTypeSpan = document.getElementById('modalFailureType');
    const defectCountSpan = document.getElementById('modalDefectCount');
    const lotNameSpan = document.getElementById('modalLotName');
    
    // 상세 정보 업데이트
    failureTypeSpan.textContent = wafer.failureType;
    const defectCount = wafer.waferMap.flat().filter(v => v === 1).length;
    defectCountSpan.textContent = defectCount;
    if (lotNameSpan) {
        lotNameSpan.textContent = wafer.lotName;
    }
    
    // 큰 웨이퍼 맵 그리기
    drawWaferDetail(canvas, wafer.waferMap, wafer.failureType);
    
    modal.style.display = 'block';
}

// 히트맵 데이터 집계 (Heatmap Engine)
function aggregateHeatmapData(wafers) {
    const mapSize = 60; // 웨이퍼 맵 크기
    const heatmapGrid = Array(mapSize).fill(null).map(() => Array(mapSize).fill(0));
    
    // 모든 웨이퍼를 순회하며 불량 위치 누적
    wafers.forEach(wafer => {
        const waferMap = wafer.waferMap;
        for (let y = 0; y < mapSize; y++) {
            for (let x = 0; x < mapSize; x++) {
                if (waferMap[y] && waferMap[y][x] === 1) {
                    // 원 좌표계로 변환하여 웨이퍼 원 내부에 있는지 확인
                    const cellX = x - mapSize / 2;
                    const cellY = y - mapSize / 2;
                    const distance = Math.sqrt(cellX * cellX + cellY * cellY);
                    
                    // 웨이퍼 원 내부에 있는 경우만 카운트
                    if (distance <= mapSize / 2) {
                        heatmapGrid[y][x]++;
                    }
                }
            }
        }
    });
    
    return heatmapGrid;
}

// 색상 계산 함수 (빈도에 따라 색상 반환)
function getHeatmapColor(frequency, maxFrequency) {
    if (maxFrequency === 0) {
        return 'rgba(240, 240, 240, 0.1)'; // 거의 투명한 회색
    }
    
    const normalized = frequency / maxFrequency;
    
    // 파란색(낮은 빈도) -> 노란색(중간) -> 빨간색(높은 빈도)
    if (normalized < 0.3) {
        // 파란색 계열
        const alpha = 0.1 + (normalized / 0.3) * 0.4;
        const intensity = Math.floor(100 + (normalized / 0.3) * 155);
        return `rgba(0, ${intensity}, 255, ${alpha})`;
    } else if (normalized < 0.7) {
        // 노란색 계열
        const factor = (normalized - 0.3) / 0.4;
        const intensity = Math.floor(155 + factor * 100);
        return `rgba(255, ${intensity}, 0, ${0.5 + factor * 0.3})`;
    } else {
        // 빨간색 계열
        const factor = (normalized - 0.7) / 0.3;
        const alpha = 0.8 + factor * 0.2;
        const intensity = Math.floor(255 - factor * 50);
        return `rgba(255, ${intensity}, 0, ${alpha})`;
    }
}

// 히트맵 렌더링
function updateHeatmap() {
    const canvas = document.getElementById('heatmapCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 20;
    
    // 히트맵 데이터 집계
    const heatmapGrid = aggregateHeatmapData(filteredWaferData);
    
    // 최대 빈도 계산
    let maxFrequency = 0;
    for (let y = 0; y < heatmapGrid.length; y++) {
        for (let x = 0; x < heatmapGrid[y].length; x++) {
            if (heatmapGrid[y][x] > maxFrequency) {
                maxFrequency = heatmapGrid[y][x];
            }
        }
    }
    
    // 범례 업데이트
    const legendMaxValue = document.getElementById('legendMaxValue');
    if (legendMaxValue) {
        legendMaxValue.textContent = maxFrequency;
    }
    
    // 캔버스 초기화
    ctx.clearRect(0, 0, size, size);
    
    // 웨이퍼 원 배경
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // 테두리
    ctx.strokeStyle = '#CCCCCC';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 히트맵 그리드 렌더링
    const mapSize = heatmapGrid.length;
    const cellSize = (radius * 2) / mapSize;
    
    for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
            const frequency = heatmapGrid[y][x];
            if (frequency > 0) {
                // 원 좌표계로 변환
                const cellX = x - mapSize / 2;
                const cellY = y - mapSize / 2;
                const distance = Math.sqrt(cellX * cellX + cellY * cellY);
                
                // 웨이퍼 원 내부에 있는 경우만 렌더링
                if (distance <= mapSize / 2) {
                    const drawX = centerX + cellX * cellSize;
                    const drawY = centerY + cellY * cellSize;
                    
                    // 색상 계산
                    const color = getHeatmapColor(frequency, maxFrequency);
                    ctx.fillStyle = color;
                    ctx.fillRect(drawX - cellSize/2, drawY - cellSize/2, cellSize, cellSize);
                }
            }
        }
    }
    
    // 마우스 이벤트 리스너 추가
    setupHeatmapTooltip(canvas, heatmapGrid, maxFrequency);
}

// 히트맵 툴팁 설정
function setupHeatmapTooltip(canvas, heatmapGrid, maxFrequency) {
    const tooltip = document.getElementById('heatmapTooltip');
    const mapSize = heatmapGrid.length;
    const size = canvas.width;
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 20;
    const cellSize = (radius * 2) / mapSize;
    
    canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // 원 중심에서의 거리 계산
        const dx = x - centerX;
        const dy = y - centerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance <= radius) {
            // 좌표 변환
            const cellX = Math.floor((dx / cellSize) + mapSize / 2);
            const cellY = Math.floor((dy / cellSize) + mapSize / 2);
            
            if (cellX >= 0 && cellX < mapSize && cellY >= 0 && cellY < mapSize) {
                const frequency = heatmapGrid[cellY][cellX];
                
                if (frequency > 0) {
                    tooltip.style.display = 'block';
                    tooltip.style.left = (e.clientX + 10) + 'px';
                    tooltip.style.top = (e.clientY - 30) + 'px';
                    tooltip.innerHTML = `
                        <div><strong>좌표:</strong> (${cellX}, ${cellY})</div>
                        <div><strong>누적 불량:</strong> ${frequency}건</div>
                        <div><strong>비율:</strong> ${maxFrequency > 0 ? ((frequency / maxFrequency) * 100).toFixed(1) : 0}%</div>
                    `;
                } else {
                    tooltip.style.display = 'none';
                }
            } else {
                tooltip.style.display = 'none';
            }
        } else {
            tooltip.style.display = 'none';
        }
    });
    
    canvas.addEventListener('mouseleave', () => {
        tooltip.style.display = 'none';
    });
}

// 웨이퍼 상세 맵 그리기
function drawWaferDetail(canvas, waferMap, failureType) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 10;
    
    // 배경
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // 테두리
    ctx.strokeStyle = '#667eea';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // 불량 위치 표시
    const mapSize = waferMap.length;
    const cellSize = (radius * 2) / mapSize;
    
    ctx.fillStyle = failureType === 'none' ? '#4CAF50' : '#F44336';
    
    for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
            if (waferMap[y][x] === 1) {
                const cellX = x - mapSize / 2;
                const cellY = y - mapSize / 2;
                const distance = Math.sqrt(cellX * cellX + cellY * cellY);
                
                if (distance <= mapSize / 2) {
                    const drawX = centerX + cellX * cellSize;
                    const drawY = centerY + cellY * cellSize;
                    ctx.fillRect(drawX - cellSize/2, drawY - cellSize/2, cellSize, cellSize);
                }
            }
        }
    }
}

// 필터 적용
function applyFilters() {
    // 체크박스에서 선택된 항목 가져오기
    const checkboxes = document.querySelectorAll('#failureTypeDropdown input[type="checkbox"]:checked');
    const selectedTypes = Array.from(checkboxes).map(cb => cb.value);
    
    // lotName 필터
    const lotSelect = document.getElementById('lotNameFilter');
    const selectedLot = lotSelect ? lotSelect.value : 'All';
    
    // AND 조건으로 필터링
    filteredWaferData = allWaferData.filter(wafer => {
        const typeMatch = selectedTypes.length === 0 || selectedTypes.includes(wafer.failureType);
        const lotMatch = selectedLot === 'All' || wafer.lotName === selectedLot;
        return typeMatch && lotMatch;
    });
    
    updateStatistics();
    updateLotDistributionChart();
    updateHeatmap();
    updateWaferGrid();
}

// lotName 필터 드롭다운 초기화
function initializeLotFilter() {
    const lotSelect = document.getElementById('lotNameFilter');
    if (!lotSelect) return;
    
    // 모든 lot 이름 수집
    const allLotNames = [...new Set(allWaferData.map(w => w.lotName))].sort();
    
    // 기존 옵션 제거 (기본 옵션 제외)
    while (lotSelect.options.length > 1) {
        lotSelect.remove(1);
    }
    
    // lot 옵션 추가
    allLotNames.forEach(lotName => {
        const option = document.createElement('option');
        option.value = lotName;
        option.textContent = lotName;
        lotSelect.appendChild(option);
    });
}

// 탭 전환 함수
function switchTab(tabName) {
    // 모든 탭 콘텐츠 숨기기
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // 모든 탭 버튼 비활성화
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 선택한 탭 콘텐츠 표시
    const targetTab = document.getElementById(`${tabName}Tab`);
    if (targetTab) {
        targetTab.classList.add('active');
    }
    
    // 선택한 탭 버튼 활성화
    const targetButton = document.querySelector(`[data-tab="${tabName}"]`);
    if (targetButton) {
        targetButton.classList.add('active');
    }
}

// 선택된 항목 표시 업데이트
function updateSelectedTypesDisplay() {
    const displayArea = document.getElementById('selectedTypesDisplay');
    const checkboxes = document.querySelectorAll('#failureTypeDropdown input[type="checkbox"]');
    
    if (!displayArea || !checkboxes.length) return;
    
    const selectedValues = Array.from(checkboxes)
        .filter(cb => cb.checked)
        .map(cb => cb.value);
    
    if (selectedValues.length === 0) {
        displayArea.innerHTML = '<span class="placeholder-text">불량 유형을 선택하세요</span>';
        return;
    }
    
    const typeLabels = {
        'none': 'None (정상)',
        'Center': 'Center',
        'Donut': 'Donut',
        'Edge-Loc': 'Edge-Loc',
        'Edge-Ring': 'Edge-Ring',
        'Loc': 'Loc',
        'Random': 'Random',
        'Scratch': 'Scratch',
        'Near-full': 'Near-full'
    };
    
    displayArea.innerHTML = selectedValues.map(value => {
        return `
            <span class="selected-type-tag">
                ${typeLabels[value] || value}
                <span class="remove-tag" data-value="${value}">×</span>
            </span>
        `;
    }).join('');
    
    // 태그 제거 버튼 이벤트
    displayArea.querySelectorAll('.remove-tag').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const value = btn.getAttribute('data-value');
            const checkbox = document.querySelector(`#failureTypeDropdown input[value="${value}"]`);
            if (checkbox) {
                checkbox.checked = false;
                applyFilters();
                updateSelectedTypesDisplay();
            }
        });
    });
}

// 드롭다운 토글
function toggleDropdown() {
    const displayArea = document.getElementById('selectedTypesDisplay');
    const dropdown = document.getElementById('failureTypeDropdown');
    
    if (!displayArea || !dropdown) return;
    
    dropdown.classList.toggle('active');
    displayArea.classList.toggle('active');
}

// 드롭다운 닫기
function closeDropdown() {
    const displayArea = document.getElementById('selectedTypesDisplay');
    const dropdown = document.getElementById('failureTypeDropdown');
    
    if (displayArea) displayArea.classList.remove('active');
    if (dropdown) dropdown.classList.remove('active');
}

// 이벤트 리스너 설정
function setupEventListeners() {
    // 드롭다운 입력창 클릭 이벤트
    const displayArea = document.getElementById('selectedTypesDisplay');
    const dropdown = document.getElementById('failureTypeDropdown');
    
    if (displayArea) {
        displayArea.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleDropdown();
        });
    }
    
    // 체크박스 변경 이벤트
    const checkboxes = document.querySelectorAll('#failureTypeDropdown input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.addEventListener('change', () => {
            applyFilters();
            updateSelectedTypesDisplay();
        });
    });
    
    // 드롭다운 외부 클릭 시 닫기
    document.addEventListener('click', (e) => {
        if (dropdown && !dropdown.contains(e.target) && !displayArea.contains(e.target)) {
            closeDropdown();
        }
    });
    
    // 전체 선택 버튼
    document.getElementById('selectAllBtn').addEventListener('click', () => {
        const checkboxes = document.querySelectorAll('#failureTypeDropdown input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.checked = true;
        });
        applyFilters();
        updateSelectedTypesDisplay();
    });
    
    // 전체 해제 버튼
    document.getElementById('clearAllBtn').addEventListener('click', () => {
        const checkboxes = document.querySelectorAll('#failureTypeDropdown input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
        });
        applyFilters();
        updateSelectedTypesDisplay();
    });
    
    // lotName 필터 드롭다운
    const lotSelect = document.getElementById('lotNameFilter');
    if (lotSelect) {
        lotSelect.addEventListener('change', applyFilters);
    }
    
    // 탭 버튼 클릭 이벤트
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            switchTab(tabName);
        });
    });
    
    // 모달 닫기
    document.querySelector('.close').addEventListener('click', () => {
        document.getElementById('waferModal').style.display = 'none';
    });
    
    window.addEventListener('click', (e) => {
        const modal = document.getElementById('waferModal');
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    // 초기 표시 업데이트
    updateSelectedTypesDisplay();
}

// 초기화
async function init() {
    try {
        await loadWaferData();
        initializeLotFilter();
        setupEventListeners();
        updateStatistics();
        updateLotDistributionChart();
        updateHeatmap();
        updateWaferGrid();
    } catch (error) {
        console.error('Initialization error:', error);
        document.body.innerHTML = '<div class="loading">데이터를 불러오는 중 오류가 발생했습니다.</div>';
    }
}

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', init);


