// YouTube Influencer Trend Analysis Frontend Logic

// State management
let channelsData = [];
let selectedCompareChannels = new Map(); // id -> channel object
let growthChartInstance = null;
let compareChartInstance = null;

// DOM Elements
const searchInput = document.getElementById('searchInput');
const keywordSelect = document.getElementById('keywordSelect');
const searchButton = document.getElementById('searchButton');
const quickChips = document.querySelectorAll('.tag-chip');
const channelsGrid = document.getElementById('channelsGrid');
const loadingState = document.getElementById('loadingState');
const welcomeMessage = document.getElementById('welcomeMessage');
const noResultsState = document.getElementById('noResultsState');
const risingSpotlight = document.getElementById('risingSpotlight');
const risingGrid = document.getElementById('risingGrid');

// Compare Elements
const compareBar = document.getElementById('compareBar');
const compareCount = document.getElementById('compareCount');
const compareThumbnails = document.getElementById('compareThumbnails');
const clearCompareBtn = document.getElementById('clearCompareBtn');
const compareSubmitBtn = document.getElementById('compareSubmitBtn');
const comparisonSection = document.getElementById('comparisonSection');
const closeComparisonBtn = document.getElementById('closeComparisonBtn');
const compareTableHeader = document.getElementById('compareTableHeader');
const compareTableBody = document.getElementById('compareTableBody');

// Modal Elements
const detailsModal = document.getElementById('detailsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const modalBanner = document.getElementById('modalBanner');
const modalAvatar = document.getElementById('modalAvatar');
const modalTitle = document.getElementById('modalTitle');
const modalCategory = document.getElementById('modalCategory');
const modalHandle = document.getElementById('modalHandle');
const modalDescription = document.getElementById('modalDescription');
const statSubscribers = document.getElementById('statSubscribers');
const statEngagement = document.getElementById('statEngagement');
const statAvgViews = document.getElementById('statAvgViews');
const statVideos = document.getElementById('statVideos');
const statTotalViews = document.getElementById('statTotalViews');
const statAge = document.getElementById('statAge');
const modalVideosGrid = document.getElementById('modalVideosGrid');

// Event Listeners
searchButton.addEventListener('click', () => {
  // Clear dropdown selection when clicking search button
  keywordSelect.value = '';
  triggerSearch();
});
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    // Clear dropdown selection when typing custom keyword
    keywordSelect.value = '';
    triggerSearch();
  }
});

// Keyword Dropdown Selector
keywordSelect.addEventListener('change', () => {
  const selectedValue = keywordSelect.value;
  if (selectedValue) {
    const selectedText = keywordSelect.options[keywordSelect.selectedIndex].text;
    searchInput.value = selectedText;
    searchKeyword(selectedValue);
  } else {
    searchInput.value = '';
    searchInput.focus();
  }
});

// Quick Search Chips
quickChips.forEach(chip => {
  chip.addEventListener('click', () => {
    quickChips.forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    
    const keyword = chip.getAttribute('data-keyword');
    searchInput.value = chip.textContent.replace('#', '');
    
    // Set keyword selector value if matching
    keywordSelect.value = keyword;
    
    searchKeyword(keyword);
  });
});

// Compare Actions
clearCompareBtn.addEventListener('click', clearComparison);
compareSubmitBtn.addEventListener('click', showComparisonDashboard);
closeComparisonBtn.addEventListener('click', hideComparisonDashboard);

// Modal Actions
closeModalBtn.addEventListener('click', closeDetailsModal);
detailsModal.addEventListener('click', (e) => {
  if (e.target === detailsModal) closeDetailsModal();
});

// Number formatter in Korean style (e.g. 1.2M -> 120만, 250K -> 25만)
function formatKoreanNumber(num) {
  if (!num || isNaN(num)) return '0';
  if (num >= 100000000) {
    const eok = num / 100000000;
    return eok % 1 === 0 ? eok.toFixed(0) + '억' : eok.toFixed(1) + '억';
  }
  if (num >= 10000) {
    const man = num / 10000;
    return man % 1 === 0 ? man.toFixed(0) + '만' : man.toFixed(1) + '만';
  }
  return num.toLocaleString('ko-KR');
}

// Age formatter in Korean (e.g. 12 -> 1년, 18 -> 1년 6개월)
function formatKoreanAge(months) {
  if (!months || isNaN(months)) return '신생 채널';
  if (months >= 12) {
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    return remainingMonths > 0 ? `${years}년 ${remainingMonths}개월` : `${years}년`;
  }
  return `${months}개월`;
}

// Trigger Search Helper
function triggerSearch() {
  const keyword = searchInput.value.trim();
  if (!keyword) {
    alert('키워드를 입력해 주세요.');
    return;
  }
  // Clear active quick chip classes
  quickChips.forEach(c => c.classList.remove('active'));
  searchKeyword(keyword);
}

// Search API Call
async function searchKeyword(keyword) {
  showLoading(true);
  hideComparisonDashboard();
  
  // Keep select dropdown in sync
  let optionFound = false;
  for (let i = 0; i < keywordSelect.options.length; i++) {
    if (keywordSelect.options[i].value === keyword) {
      keywordSelect.selectedIndex = i;
      optionFound = true;
      break;
    }
  }
  if (!optionFound) {
    keywordSelect.value = "";
  }
  
  try {
    const response = await fetch(`/api/search?q=${encodeURIComponent(keyword)}`);
    if (!response.ok) {
      throw new Error('API server returned error');
    }
    
    channelsData = await response.ok ? await response.json() : [];
    
    if (channelsData.length === 0) {
      showNoResults();
    } else {
      renderChannels(channelsData);
    }
  } catch (error) {
    console.error('Error fetching trends:', error);
    showNoResults();
  } finally {
    showLoading(false);
  }
}

// Control UI State during loading
function showLoading(isLoading) {
  if (isLoading) {
    loadingState.classList.remove('hidden');
    channelsGrid.classList.add('hidden');
    risingSpotlight.classList.add('hidden');
    welcomeMessage.classList.add('hidden');
    noResultsState.classList.add('hidden');
  } else {
    loadingState.classList.add('hidden');
  }
}

function showNoResults() {
  noResultsState.classList.remove('hidden');
  channelsGrid.classList.add('hidden');
  risingSpotlight.classList.add('hidden');
  welcomeMessage.classList.add('hidden');
}

// Render Rising Spotlight Section (TOP 3 Rookies)
function renderRisingSpotlight(channels) {
  risingGrid.innerHTML = '';
  
  if (channels.length < 3) {
    risingSpotlight.classList.add('hidden');
    return;
  }
  
  // Calculate rising score for each channel
  // Formula: engagementRate * (1 + 48 / Math.max(6, ageMonths))
  // Gives younger channels with high engagement a huge advantage!
  const scoredChannels = channels.map(ch => {
    const risingScore = ch.engagementRate * (1 + (48 / Math.max(6, ch.ageMonths)));
    return { ch, risingScore };
  });
  
  // Sort descending by risingScore
  scoredChannels.sort((a, b) => b.risingScore - a.risingScore);
  
  // Take top 3
  const top3 = scoredChannels.slice(0, 3);
  
  top3.forEach((item, index) => {
    const channel = item.ch;
    const card = document.createElement('div');
    card.className = 'card channel-card rising-card';
    
    // Check if channel is checked for comparison
    const isCompared = selectedCompareChannels.has(channel.id);
    
    card.innerHTML = `
      <!-- Comparison Checkbox -->
      <div class="card-compare-checkbox" onclick="event.stopPropagation()">
        <input type="checkbox" id="chk-rising-${channel.id}" ${isCompared ? 'checked' : ''} onchange="toggleCompare('${channel.id}')">
        <label for="chk-rising-${channel.id}">비교하기</label>
      </div>

      <!-- Rookie badge -->
      <div class="rising-badge-wrapper">
        <span class="rising-badge">ROOKIE #${index + 1}</span>
      </div>

      <div onclick="openDetailsModal('${channel.id}')" style="flex: 1; display: flex; flex-direction: column; justify-content: space-between; padding-top: 0.5rem;">
        <div>
          <!-- Header -->
          <div class="channel-card-header" style="margin-bottom: 1rem;">
            <img src="${channel.avatar}" alt="${channel.title}" class="card-avatar" style="width: 60px; height: 60px;">
            <div class="card-info">
              <h3 style="max-width: 140px;">${channel.title}</h3>
              <span class="badge badge-primary">${channel.category}</span>
            </div>
          </div>
          <p class="card-description" style="margin-bottom: 1rem; height: 2.6rem;">${channel.description || '채널 설명이 없습니다.'}</p>
        </div>

        <div>
          <!-- Stats badge highlight -->
          <div class="rising-highlight">
            <span class="rising-highlight-label">성장 활성 지수</span>
            <span class="rising-highlight-value">${Math.round(item.risingScore * 10)}%</span>
          </div>

          <div class="card-stats" style="grid-template-columns: repeat(2, 1fr); padding-top: 1rem; margin-top: 1rem;">
            <div class="stat-item">
              <span class="stat-label">구독자수</span>
              <span class="stat-value" style="font-size: 0.9rem;">${formatKoreanNumber(channel.subscribers)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">인게이지먼트</span>
              <span class="stat-value" style="font-size: 0.9rem;">${channel.engagementRate}%</span>
            </div>
          </div>
        </div>
      </div>
    `;
    
    risingGrid.appendChild(card);
  });
  
  risingSpotlight.classList.remove('hidden');
}

// Render Channel Cards
function renderChannels(channels) {
  noResultsState.classList.add('hidden');
  welcomeMessage.classList.add('hidden');
  channelsGrid.classList.remove('hidden');
  
  // Render Rising Spotlight at the top
  renderRisingSpotlight(channels);
  
  channelsGrid.innerHTML = '';
  
  channels.forEach((channel, index) => {
    const card = document.createElement('div');
    card.className = 'card channel-card';
    
    // Check if channel is checked for comparison
    const isCompared = selectedCompareChannels.has(channel.id);
    
    card.innerHTML = `
      <!-- Comparison Checkbox -->
      <div class="card-compare-checkbox" onclick="event.stopPropagation()">
        <input type="checkbox" id="chk-${channel.id}" ${isCompared ? 'checked' : ''} onchange="toggleCompare('${channel.id}')">
        <label for="chk-${channel.id}">비교하기</label>
      </div>

      <div onclick="openDetailsModal('${channel.id}')" style="flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <!-- Header -->
          <div class="channel-card-header">
            <div class="avatar-wrapper">
              <img src="${channel.avatar}" alt="${channel.title}" class="card-avatar">
              <div class="rank-badge">${index + 1}</div>
            </div>
            <div class="card-info">
              <h3>${channel.title}</h3>
              <span class="badge badge-primary">${channel.category}</span>
            </div>
          </div>

          <!-- Description -->
          <p class="card-description">${channel.description || '채널 설명이 없습니다.'}</p>
        </div>

        <div>
          <!-- Stats -->
          <div class="card-stats">
            <div class="stat-item">
              <span class="stat-label">구독자수</span>
              <span class="stat-value">${formatKoreanNumber(channel.subscribers)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">평균조회수</span>
              <span class="stat-value">${formatKoreanNumber(channel.avgRecentViews)}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">인게이지먼트</span>
              <span class="stat-value">${channel.engagementRate}%</span>
            </div>
          </div>

          <!-- Action Hover text -->
          <div class="card-footer-action">
            <span>성장 분석 리포트 보기</span>
            <i data-lucide="chevron-right" style="width: 1rem; height: 1rem;"></i>
          </div>
        </div>
      </div>
    `;
    
    channelsGrid.appendChild(card);
  });
  
  // Render Lucide icons loaded inside the cards
  lucide.createIcons();
}

// Toggle Compare function globally
window.toggleCompare = function(channelId) {
  const channel = channelsData.find(c => c.id === channelId);
  const checkbox = document.getElementById(`chk-${channelId}`);
  const risingCheckbox = document.getElementById(`chk-rising-${channelId}`);
  
  if (!channel) return;
  
  if (selectedCompareChannels.has(channelId)) {
    selectedCompareChannels.delete(channelId);
    if (checkbox) checkbox.checked = false;
    if (risingCheckbox) risingCheckbox.checked = false;
  } else {
    if (selectedCompareChannels.size >= 3) {
      if (checkbox) checkbox.checked = false;
      if (risingCheckbox) risingCheckbox.checked = false;
      alert('최대 3개 채널까지만 동시에 비교할 수 있습니다.');
      return;
    }
    selectedCompareChannels.set(channelId, channel);
    if (checkbox) checkbox.checked = true;
    if (risingCheckbox) risingCheckbox.checked = true;
  }
  
  updateCompareBar();
};

// Update floating comparison bar
function updateCompareBar() {
  const size = selectedCompareChannels.size;
  if (size > 0) {
    compareBar.classList.remove('hidden');
    compareCount.textContent = size;
    
    // Render mini thumbnails
    compareThumbnails.innerHTML = '';
    selectedCompareChannels.forEach(ch => {
      const img = document.createElement('img');
      img.src = ch.avatar;
      img.alt = ch.title;
      img.className = 'compare-thumb';
      img.title = ch.title;
      compareThumbnails.appendChild(img);
    });
  } else {
    compareBar.classList.add('hidden');
  }
}

// Clear all channels from comparison list
function clearComparison() {
  selectedCompareChannels.clear();
  updateCompareBar();
  
  // Uncheck all checkboxes in the grid
  channelsData.forEach(ch => {
    const chk = document.getElementById(`chk-${ch.id}`);
    if (chk) chk.checked = false;
    const risingChk = document.getElementById(`chk-rising-${ch.id}`);
    if (risingChk) risingChk.checked = false;
  });
}

// Hide Comparison Section
function hideComparisonDashboard() {
  comparisonSection.classList.add('hidden');
}

// Show and Draw Comparison Dashboard
function showComparisonDashboard() {
  if (selectedCompareChannels.size < 2) {
    alert('비교 대시보드를 보려면 최소 2개 이상의 채널을 선택해 주세요.');
    return;
  }
  
  comparisonSection.classList.remove('hidden');
  // Scroll to comparison section
  comparisonSection.scrollIntoView({ behavior: 'smooth' });
  
  const selectedList = Array.from(selectedCompareChannels.values());
  
  // 1. Build Headers for Table
  compareTableHeader.innerHTML = '<th>분석 지표</th>';
  selectedList.forEach(ch => {
    const th = document.createElement('th');
    th.className = 'table-channel-name';
    th.innerHTML = `<img src="${ch.avatar}" class="table-channel-avatar"> ${ch.title}`;
    compareTableHeader.appendChild(th);
  });
  
  // 2. Build rows for details comparison
  const rows = [
    { label: '메인 카테고리', key: 'category', format: v => v },
    { label: '구독자 수', key: 'subscribers', format: formatKoreanNumber, highlightMax: true },
    { label: '인게이지먼트 비율', key: 'engagementRate', format: v => `${v}%`, highlightMax: true },
    { label: '최근 평균 조회수', key: 'avgRecentViews', format: formatKoreanNumber, highlightMax: true },
    { label: '총 업로드 동영상 수', key: 'videos', format: formatKoreanNumber, highlightMax: true },
    { label: '누적 동영상 조회수', key: 'views', format: formatKoreanNumber, highlightMax: true },
    { label: '채널 개설 연령', key: 'ageMonths', format: formatKoreanAge }
  ];
  
  compareTableBody.innerHTML = '';
  
  rows.forEach(row => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${row.label}</td>`;
    
    // Find maximum value to highlight if needed
    let maxValue = -1;
    if (row.highlightMax) {
      maxValue = Math.max(...selectedList.map(ch => ch[row.key]));
    }
    
    selectedList.forEach(ch => {
      const val = ch[row.key];
      const isMax = row.highlightMax && val === maxValue;
      const displayVal = row.format(val);
      
      const td = document.createElement('td');
      if (isMax) {
        td.className = 'highlight-row';
        td.innerHTML = `<i data-lucide="crown" style="width: 1rem; height: 1rem; color: #ffd700; display: inline; vertical-align: middle; margin-right: 0.25rem;"></i> ${displayVal}`;
      } else {
        td.textContent = displayVal;
      }
      tr.appendChild(td);
    });
    
    compareTableBody.appendChild(tr);
  });
  
  lucide.createIcons();
  
  // 3. Render Multi-line Chart
  if (compareChartInstance) {
    compareChartInstance.destroy();
  }
  
  const ctx = document.getElementById('compareChart').getContext('2d');
  
  const dates = selectedList[0].growthTrend.map(pt => pt.date);
  const colors = ['#00f2fe', '#bd5cfa', '#ff0844']; // Cyan, Purple, Rose
  
  const datasets = selectedList.map((ch, idx) => {
    return {
      label: ch.title,
      data: ch.growthTrend.map(pt => pt.subscribers),
      borderColor: colors[idx % colors.length],
      backgroundColor: 'transparent',
      borderWidth: 3,
      pointBackgroundColor: colors[idx % colors.length],
      pointHoverRadius: 7,
      tension: 0.3
    };
  });
  
  compareChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: dates,
      datasets: datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#fff',
            font: { family: 'Outfit', size: 12 }
          }
        },
        tooltip: {
          padding: 12,
          backgroundColor: 'rgba(15, 14, 28, 0.95)',
          titleFont: { family: 'Outfit', size: 14, weight: 'bold' },
          bodyFont: { family: 'Inter', size: 13 },
          callbacks: {
            label: function(context) {
              return ` ${context.dataset.label}: ${formatKoreanNumber(context.raw)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#a0aec0', font: { family: 'Inter', size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: {
            color: '#a0aec0',
            font: { family: 'Outfit', size: 11 },
            callback: function(value) {
              return formatKoreanNumber(value);
            }
          }
        }
      }
    }
  });
}

// Open Channel Detail Modal
function openDetailsModal(channelId) {
  const channel = channelsData.find(c => c.id === channelId);
  if (!channel) return;
  
  // Set basic details
  modalBanner.src = channel.banner;
  modalAvatar.src = channel.avatar;
  modalTitle.textContent = channel.title;
  modalCategory.textContent = channel.category;
  modalHandle.textContent = channel.customUrl || `@${channel.id}`;
  modalDescription.textContent = channel.description || '채널 설명이 없습니다.';
  
  // Set stat badges
  statSubscribers.textContent = formatKoreanNumber(channel.subscribers);
  statEngagement.textContent = `${channel.engagementRate}%`;
  statAvgViews.textContent = formatKoreanNumber(channel.avgRecentViews);
  statVideos.textContent = formatKoreanNumber(channel.videos);
  statTotalViews.textContent = formatKoreanNumber(channel.views);
  statAge.textContent = formatKoreanAge(channel.ageMonths);
  
  // Render Recent Videos
  modalVideosGrid.innerHTML = '';
  if (channel.recentVideos && channel.recentVideos.length > 0) {
    channel.recentVideos.forEach(video => {
      const vidCard = document.createElement('a');
      vidCard.className = 'video-item';
      vidCard.href = `https://www.youtube.com/watch?v=${video.id}`;
      vidCard.target = '_blank';
      
      vidCard.innerHTML = `
        <div class="video-thumbnail-wrapper">
          <img src="${video.thumbnail || 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=480&auto=format&fit=crop&q=60'}" alt="${video.title}" class="video-thumbnail">
          <div class="video-overlay-play">
            <i data-lucide="play-circle" class="play-icon"></i>
          </div>
        </div>
        <div class="video-details">
          <h4 class="video-title" title="${video.title}">${video.title}</h4>
          <div class="video-meta">
            <span class="video-views">조회수 ${formatKoreanNumber(video.views)}회</span>
            <span class="video-date">${new Date(video.publishedAt).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}</span>
          </div>
        </div>
      `;
      modalVideosGrid.appendChild(vidCard);
    });
  } else {
    modalVideosGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 2rem;">최근 업로드된 영상 데이터를 가져올 수 없습니다.</div>';
  }
  
  // Draw growth chart
  drawGrowthChart(channel);
  
  // Show Modal Overlay
  detailsModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden'; // Disable background scrolling
  
  // Update Lucide Icons
  lucide.createIcons();
}

function closeDetailsModal() {
  detailsModal.classList.add('hidden');
  document.body.style.overflow = ''; // Enable background scrolling
}

// Render Subscriber Growth Chart for Details Modal
function drawGrowthChart(channel) {
  if (growthChartInstance) {
    growthChartInstance.destroy();
  }
  
  const ctx = document.getElementById('growthChart').getContext('2d');
  
  const labels = channel.growthTrend.map(pt => pt.date);
  const subsData = channel.growthTrend.map(pt => pt.subscribers);
  
  growthChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: '구독자 수',
        data: subsData,
        borderColor: '#00f2fe',
        borderWidth: 3,
        backgroundColor: 'rgba(0, 242, 254, 0.08)',
        fill: true,
        pointBackgroundColor: '#00f2fe',
        pointHoverRadius: 7,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          padding: 12,
          backgroundColor: 'rgba(15, 14, 28, 0.95)',
          titleFont: { family: 'Outfit', size: 14, weight: 'bold' },
          bodyFont: { family: 'Inter', size: 13 },
          callbacks: {
            label: function(context) {
              return ` 구독자 수: ${formatKoreanNumber(context.raw)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#a0aec0', font: { family: 'Inter', size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: {
            color: '#a0aec0',
            font: { family: 'Outfit', size: 11 },
            callback: function(value) {
              return formatKoreanNumber(value);
            }
          }
        }
      }
    }
  });
}

// Auto Search default keyword on load
window.addEventListener('DOMContentLoaded', () => {
  // Select first keyword as default
  const defaultKeyword = 'IT테크';
  quickChips[0].classList.add('active');
  searchKeyword(defaultKeyword);
});
