/**
 * Core Application Controller for Predictive Analytics Dashboard
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- STATE MANAGEMENT ---
  const state = {
    rawCSVData: null,
    cleanedData: null,
    columns: [],
    xColumn: '',
    yColumn: '',
    trainRatio: 0.8,
    modelName: 'linear',
    modelInstance: null,
    forecastHorizon: 12,
    chart: null
  };

  // --- UI ELEMENTS ---
  const datasetSelect = document.getElementById('datasetSelect');
  const uploadZone = document.getElementById('uploadZone');
  const csvFileInput = document.getElementById('csvFileInput');
  const datasetMeta = document.getElementById('datasetMeta');
  const metaRowsCount = document.getElementById('metaRowsCount');
  const metaMissingCount = document.getElementById('metaMissingCount');
  const predictorColumn = document.getElementById('predictorColumn');
  const targetColumn = document.getElementById('targetColumn');
  const missingImputation = document.getElementById('missingImputation');
  const sortChronologically = document.getElementById('sortChronologically');
  const previewTable = document.getElementById('previewTable');
  
  const modelSelect = document.getElementById('modelSelect');
  const splitRatio = document.getElementById('splitRatio');
  const splitRatioValue = document.getElementById('splitRatioValue');
  const forecastHorizon = document.getElementById('forecastHorizon');
  const trainModelBtn = document.getElementById('trainModelBtn');
  
  // Model Parameters Rows
  const paramDegreeRow = document.getElementById('paramDegreeRow');
  const paramSmaWindowRow = document.getElementById('paramSmaWindowRow');
  const paramAlphaRow = document.getElementById('paramAlphaRow');
  const paramBetaRow = document.getElementById('paramBetaRow');
  
  const polyDegree = document.getElementById('polyDegree');
  const smaWindow = document.getElementById('smaWindow');
  const alphaSlider = document.getElementById('alphaSlider');
  const alphaSliderValue = document.getElementById('alphaSliderValue');
  const betaSlider = document.getElementById('betaSlider');
  const betaSliderValue = document.getElementById('betaSliderValue');

  // Metrics elements
  const metricR2 = document.getElementById('metricR2');
  const metricR2Bar = document.getElementById('metricR2Bar');
  const metricR2Label = document.getElementById('metricR2Label');
  const metricMAE = document.getElementById('metricMAE');
  const metricMAELabel = document.getElementById('metricMAELabel');
  const metricRMSE = document.getElementById('metricRMSE');
  const metricRMSELabel = document.getElementById('metricRMSELabel');
  const metricMSE = document.getElementById('metricMSE');
  const metricMSELabel = document.getElementById('metricMSELabel');
  const modelSummaryDisplay = document.getElementById('modelSummaryDisplay');
  
  const statusIndicator = document.getElementById('statusIndicator');
  const statusText = document.getElementById('statusText');

  // --- COMPONENT INITIALIZATION ---
  initEventListeners();
  loadSelectedDataset(); // Load default dataset

  // --- EVENT LISTENERS ---
  function initEventListeners() {
    // Dataset Selection
    datasetSelect.addEventListener('change', () => {
      if (datasetSelect.value === 'custom') {
        uploadZone.classList.remove('hidden');
        datasetMeta.classList.add('hidden');
        clearSelectors();
      } else {
        uploadZone.classList.add('hidden');
        loadSelectedDataset();
      }
    });

    // File Upload Handlers
    csvFileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) handleCustomCSV(file);
    });

    // Drag and drop events
    uploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadZone.classList.add('dragover');
    });

    uploadZone.addEventListener('dragleave', () => {
      uploadZone.classList.remove('dragover');
    });

    uploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadZone.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file && file.name.endsWith('.csv')) {
        csvFileInput.files = e.dataTransfer.files;
        handleCustomCSV(file);
      } else {
        showStatus('Invalid file. Please drop a .csv file.', 'idle');
      }
    });

    // Column updates
    predictorColumn.addEventListener('change', () => {
      state.xColumn = predictorColumn.value;
      if (state.rawCSVData) processAndPreviewData();
    });

    targetColumn.addEventListener('change', () => {
      state.yColumn = targetColumn.value;
      if (state.rawCSVData) processAndPreviewData();
    });

    // Model Selector Hyperparameter visibility
    modelSelect.addEventListener('change', () => {
      state.modelName = modelSelect.value;
      updateParameterVisibility();
    });

    // Slider updates
    splitRatio.addEventListener('input', () => {
      splitRatioValue.textContent = `${splitRatio.value}% / ${100 - splitRatio.value}%`;
    });

    alphaSlider.addEventListener('input', () => {
      alphaSliderValue.textContent = alphaSlider.value;
    });

    betaSlider.addEventListener('input', () => {
      betaSliderValue.textContent = betaSlider.value;
    });

    // Train button
    trainModelBtn.addEventListener('click', () => {
      runTrainingAndForecasting();
    });

    // Watch clean choices
    missingImputation.addEventListener('change', () => {
      if (state.rawCSVData) processAndPreviewData();
    });
    sortChronologically.addEventListener('change', () => {
      if (state.rawCSVData) processAndPreviewData();
    });
  }

  // --- DATA LOADING & FALLBACK SYSTEMS ---
  
  // High reliability fallback generator in case fetch is blocked by CORS/file://
  function generateDataOnFly(datasetName) {
    const rows = [];
    if (datasetName === 'sales_data.csv') {
      rows.push(['Date', 'Sales']);
      const startDate = new Date('2023-01-01');
      for (let i = 0; i < 36; i++) {
        const d = new Date(startDate);
        d.setMonth(startDate.getMonth() + i);
        const dateStr = d.toISOString().split('T')[0].substring(0, 7) + '-01';
        // Base growth + seasonality (spikes in Dec and Jul)
        const month = d.getMonth();
        const base = 12000 + i * 400;
        const seasonalMultiplier = month === 11 ? 1.4 : (month === 6 ? 1.15 : 1.0);
        const sales = Math.round(base * seasonalMultiplier + (Math.random() * 500 - 250));
        rows.push([dateStr, sales]);
      }
    } else if (datasetName === 'weather_data.csv') {
      rows.push(['Date', 'Temperature']);
      const startDate = new Date('2025-01-01');
      for (let i = 0; i < 365; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        const dateStr = d.toISOString().split('T')[0];
        const angle = (2 * Math.PI * (i - 110)) / 365;
        let temp = 18 + 12 * Math.sin(angle) + (Math.random() * 3 - 1.5);
        temp = Math.round(temp * 10) / 10;
        // Insert a few missing values
        if (i > 10 && i < 350 && i % 40 === 0) {
          rows.push([dateStr, '']);
        } else {
          rows.push([dateStr, temp]);
        }
      }
    } else if (datasetName === 'stock_data.csv') {
      rows.push(['Date', 'Close']);
      const startDate = new Date('2025-01-01');
      let currentPrice = 120.0;
      let count = 0;
      for (let i = 0; i < 180; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        if (d.getDay() === 0 || d.getDay() === 6) continue; // skip weekends
        const dateStr = d.toISOString().split('T')[0];
        const drift = 0.15;
        const noise = (Math.random() - 0.48) * 3;
        currentPrice += drift + noise;
        let priceVal = Math.round(currentPrice * 100) / 100;
        
        if (count > 5 && count % 35 === 0) {
          rows.push([dateStr, '']);
        } else {
          rows.push([dateStr, priceVal]);
        }
        count++;
      }
    }
    
    // Convert array structure to PapaParse compatible format
    return rows.map(r => r.join(',')).join('\n');
  }

  function loadSelectedDataset() {
    const filename = datasetSelect.value;
    showStatus(`Loading dataset ${filename}...`, 'training');

    fetch(`datasets/${filename}`)
      .then(res => {
        if (!res.ok) throw new Error("Fetch failed (CORS or missing file)");
        return res.text();
      })
      .then(csvText => {
        parseCSVData(csvText);
        showStatus('Dataset loaded successfully', 'loaded');
      })
      .catch(err => {
        console.warn(`Local fetch failed for ${filename}, generating data locally in browser:`, err);
        const backupCSV = generateDataOnFly(filename);
        parseCSVData(backupCSV);
        showStatus('Dataset generated locally (offline fallback)', 'loaded');
      });
  }

  function handleCustomCSV(file) {
    showStatus(`Reading custom file: ${file.name}...`, 'training');
    const reader = new FileReader();
    reader.onload = (e) => {
      parseCSVData(e.target.result);
      showStatus('Custom dataset uploaded successfully', 'loaded');
    };
    reader.onerror = () => {
      showStatus('Error reading file.', 'idle');
    };
    reader.readAsText(file);
  }

  function parseCSVData(csvText) {
    Papa.parse(csvText, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        state.rawCSVData = results.data;
        state.columns = results.meta.fields || [];
        datasetMeta.classList.remove('hidden');
        metaRowsCount.textContent = state.rawCSVData.length;
        
        // Count missing cells
        let missing = 0;
        state.rawCSVData.forEach(row => {
          state.columns.forEach(col => {
            if (row[col] === null || row[col] === undefined || row[col] === '') {
              missing++;
            }
          });
        });
        metaMissingCount.textContent = missing;

        populateColumnSelectors();
        autoDetectColumns();
        processAndPreviewData();
      },
      error: (err) => {
        showStatus(`Parsing error: ${err.message}`, 'idle');
      }
    });
  }

  // --- PARAMETER DISPLAY TOGGLING ---
  function updateParameterVisibility() {
    // Hide all
    paramDegreeRow.classList.add('hidden');
    paramSmaWindowRow.classList.add('hidden');
    paramAlphaRow.classList.add('hidden');
    paramBetaRow.classList.add('hidden');

    // Show selected
    if (state.modelName === 'polynomial') {
      paramDegreeRow.classList.remove('hidden');
    } else if (state.modelName === 'sma') {
      paramSmaWindowRow.classList.remove('hidden');
    } else if (state.modelName === 'ses') {
      paramAlphaRow.classList.remove('hidden');
    } else if (state.modelName === 'des') {
      paramAlphaRow.classList.remove('hidden');
      paramBetaRow.classList.remove('hidden');
    }
  }

  function clearSelectors() {
    predictorColumn.innerHTML = '<option value="">Select column...</option>';
    targetColumn.innerHTML = '<option value="">Select column...</option>';
    predictorColumn.disabled = true;
    targetColumn.disabled = true;
  }

  function populateColumnSelectors() {
    clearSelectors();
    state.columns.forEach(col => {
      const opt1 = document.createElement('option');
      opt1.value = col;
      opt1.textContent = col;
      predictorColumn.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = col;
      opt2.textContent = col;
      targetColumn.appendChild(opt2);
    });
    predictorColumn.disabled = false;
    targetColumn.disabled = false;
  }

  function autoDetectColumns() {
    // Autodetect Predictor (Date/X)
    let bestX = '';
    const xKeywords = ['date', 'time', 'year', 'month', 'day', 'timestamp', 'x'];
    for (let col of state.columns) {
      const lower = col.toLowerCase();
      if (xKeywords.some(kw => lower.includes(kw))) {
        bestX = col;
        break;
      }
    }
    // Fallback to first column
    state.xColumn = bestX || state.columns[0] || '';
    predictorColumn.value = state.xColumn;

    // Autodetect Target (Y)
    let bestY = '';
    const yKeywords = ['sales', 'temp', 'close', 'price', 'value', 'y', 'amount', 'qty'];
    for (let col of state.columns) {
      if (col === state.xColumn) continue;
      const lower = col.toLowerCase();
      if (yKeywords.some(kw => lower.includes(kw))) {
        bestY = col;
        break;
      }
    }
    // Fallback to first non-X numeric column
    if (!bestY && state.rawCSVData.length > 0) {
      const sample = state.rawCSVData[0];
      for (let col of state.columns) {
        if (col === state.xColumn) continue;
        if (typeof sample[col] === 'number') {
          bestY = col;
          break;
        }
      }
    }
    state.yColumn = bestY || state.columns[1] || '';
    targetColumn.value = state.yColumn;
  }

  // --- DATA CLEANING & PREPROCESSING ---
  function processAndPreviewData() {
    const xCol = state.xColumn;
    const yCol = state.yColumn;

    if (!xCol || !yCol) return;

    // Calculate Y mean & median for imputation
    const validYValues = state.rawCSVData
      .map(row => Number(row[yCol]))
      .filter(v => !isNaN(v) && v !== null && v !== undefined && v !== '');

    let yMean = 0;
    let yMedian = 0;
    if (validYValues.length > 0) {
      yMean = validYValues.reduce((a, b) => a + b, 0) / validYValues.length;
      const sorted = [...validYValues].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      yMedian = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }

    // Process rows
    let processed = [];
    state.rawCSVData.forEach(row => {
      let xRaw = row[xCol];
      let yRaw = row[yCol];

      // If X is missing or invalid date/num, drop this row regardless
      if (xRaw === null || xRaw === undefined || xRaw === '') {
        return;
      }

      // Check Y value
      let yVal = Number(yRaw);
      let isYMissing = yRaw === null || yRaw === undefined || yRaw === '' || isNaN(yVal);

      if (isYMissing) {
        const imputationMode = missingImputation.value;
        if (imputationMode === 'drop') {
          return; // skip row
        } else if (imputationMode === 'mean') {
          yVal = yMean;
        } else if (imputationMode === 'median') {
          yVal = yMedian;
        }
      }

      processed.push({
        xLabel: String(xRaw),
        yValue: yVal
      });
    });

    // Optional chronological sort (supports date sorting and number sorting)
    if (sortChronologically.checked) {
      processed.sort((a, b) => {
        const dateA = new Date(a.xLabel);
        const dateB = new Date(b.xLabel);
        // If they are valid dates, sort by date
        if (!isNaN(dateA.getTime()) && !isNaN(dateB.getTime())) {
          return dateA.getTime() - dateB.getTime();
        }
        // Fallback to numeric or lexical sort
        const numA = Number(a.xLabel);
        const numB = Number(b.xLabel);
        if (!isNaN(numA) && !isNaN(numB)) {
          return numA - numB;
        }
        return a.xLabel.localeCompare(b.xLabel);
      });
    }

    state.cleanedData = processed;

    // Update dataset preview table
    renderPreviewTable();
    
    // Update chart with raw actuals
    updateChartWithRaw();
  }

  function renderPreviewTable() {
    const tbody = previewTable.querySelector('tbody');
    tbody.innerHTML = '';

    const displayData = state.cleanedData.slice(0, 5);
    if (displayData.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="placeholder-cell">No valid rows after preprocessing.</td></tr>';
      return;
    }

    displayData.forEach((row, idx) => {
      const tr = document.createElement('tr');
      
      const tdIdx = document.createElement('td');
      tdIdx.textContent = idx + 1;
      
      const tdX = document.createElement('td');
      tdX.textContent = row.xLabel;
      
      const tdY = document.createElement('td');
      tdY.textContent = typeof row.yValue === 'number' ? row.yValue.toLocaleString() : row.yValue;
      
      tr.appendChild(tdIdx);
      tr.appendChild(tdX);
      tr.appendChild(tdY);
      tbody.appendChild(tr);
    });

    if (state.cleanedData.length > 5) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.style.textAlign = 'center';
      td.textContent = `... and ${state.cleanedData.length - 5} more rows`;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
  }

  // --- MODEL TRAINING & FORECAST ENGINE ---
  function runTrainingAndForecasting() {
    if (!state.cleanedData || state.cleanedData.length === 0) {
      showStatus('No preprocessed data to train on.', 'idle');
      return;
    }

    showStatus('Training model and generating forecast...', 'training');
    
    // 1. Prepare numerical X indices (for regression/time series modeling)
    const nTotal = state.cleanedData.length;
    const X_numeric = Array.from({ length: nTotal }, (_, i) => i);
    const Y_values = state.cleanedData.map(d => d.yValue);
    const dateLabels = state.cleanedData.map(d => d.xLabel);

    // 2. Train/Test Split
    const splitPct = Number(splitRatio.value) / 100;
    const trainSize = Math.floor(nTotal * splitPct);
    
    if (trainSize < 2) {
      showStatus('Training set size is too small (needs at least 2 points).', 'idle');
      return;
    }

    const X_train = X_numeric.slice(0, trainSize);
    const Y_train = Y_values.slice(0, trainSize);
    
    const X_test = X_numeric.slice(trainSize);
    const Y_test = Y_values.slice(trainSize);

    // 3. Model Instantiation & Tuning Fitting
    let model;
    const selectedModel = state.modelName;

    try {
      if (selectedModel === 'linear') {
        model = new LinearRegression();
        model.fit(X_train, Y_train);
        state.modelInstance = model;
        
        // Mathematical summary
        const sign = model.intercept >= 0 ? '+' : '-';
        modelSummaryDisplay.textContent = `Linear Regression Model:\nFormula: y = ${model.slope.toFixed(4)} * x ${sign} ${Math.abs(model.intercept).toFixed(4)}\n\nWhere:\nx is the chronological index.\nslope (m) = ${model.slope.toFixed(6)}\nintercept (c) = ${model.intercept.toFixed(6)}`;

      } else if (selectedModel === 'polynomial') {
        const degree = parseInt(polyDegree.value, 10);
        model = new PolynomialRegression(degree);
        model.fit(X_train, Y_train);
        state.modelInstance = model;

        // Mathematical summary
        let formula = `y = `;
        model.coeffs.forEach((c, idx) => {
          if (idx === 0) formula += `${c.toFixed(4)}`;
          else {
            const sign = c >= 0 ? '+' : '-';
            formula += ` ${sign} ${Math.abs(c).toFixed(4)} * x^${idx}`;
          }
        });
        modelSummaryDisplay.textContent = `Polynomial Regression (Degree ${degree}):\nFormula: ${formula}\n\nCoefficients:\n${model.coeffs.map((c, i) => `Beta_${i} = ${c.toFixed(6)}`).join('\n')}`;

      } else if (selectedModel === 'sma') {
        const win = parseInt(smaWindow.value, 10);
        if (win > trainSize) {
          throw new Error(`SMA window size (${win}) cannot exceed training size (${trainSize})`);
        }
        model = new SimpleMovingAverage(win);
        model.fit(X_train, Y_train);
        state.modelInstance = model;
        modelSummaryDisplay.textContent = `Simple Moving Average (SMA):\nWindow Size: ${win} periods\n\nMethod:\nComputes rolling averages of the previous ${win} points.\nForecast repeats moving averages sequentially using predictions.`;

      } else if (selectedModel === 'ses') {
        const alpha = parseFloat(alphaSlider.value);
        model = new SingleExponentialSmoothing(alpha);
        model.fit(X_train, Y_train);
        state.modelInstance = model;
        modelSummaryDisplay.textContent = `Single Exponential Smoothing (SES):\nSmoothing Factor (Alpha): ${alpha}\nFinal Level (L_t): ${model.level.toFixed(4)}\n\nMethod:\nS_t = ${alpha} * Y_t + ${(1 - alpha).toFixed(2)} * S_{t-1}\nFuture forecast remains flat at final level.`;

      } else if (selectedModel === 'des') {
        const alpha = parseFloat(alphaSlider.value);
        const beta = parseFloat(betaSlider.value);
        model = new DoubleExponentialSmoothing(alpha, beta);
        model.fit(X_train, Y_train);
        state.modelInstance = model;
        modelSummaryDisplay.textContent = `Double Exponential Smoothing (Holt's Linear):\nLevel Factor (Alpha): ${alpha}\nTrend Factor (Beta): ${beta}\nFinal Level (L_t): ${model.level.toFixed(4)}\nFinal Trend (T_t): ${model.trend.toFixed(4)}\n\nMethod:\nF_{t+h} = L_t + h * T_t\nForecast models linear trends.`;
      }

      // 4. Generate Predictions & Forecast
      // Fits on training set
      const Y_train_pred = model.predict(X_train);
      
      // Predictions on testing set (if applicable)
      let Y_test_pred = [];
      if (X_test.length > 0) {
        Y_test_pred = model.predict(X_numeric).slice(trainSize);
      }

      // Compute Evaluation Metrics
      // We evaluate on testing data if available. Otherwise, evaluate on training data.
      let evalActual = Y_test;
      let evalPred = Y_test_pred;
      let isTestingEval = true;

      if (X_test.length === 0) {
        evalActual = Y_train;
        evalPred = Y_train_pred;
        isTestingEval = false;
      }

      const metrics = Metrics.calculate(evalActual, evalPred);
      displayMetrics(metrics, isTestingEval);

      // Generate future forecast steps
      const horizonSteps = parseInt(forecastHorizon.value, 10);
      const lastNumericX = nTotal - 1;
      const forecastPoints = model.forecast(lastNumericX, horizonSteps);

      // Create future labels/dates
      const forecastLabels = generateFutureLabels(dateLabels[nTotal - 1], horizonSteps);

      // 5. Update Visualizations
      renderChart(dateLabels, Y_values, Y_train_pred, Y_test_pred, trainSize, forecastLabels, forecastPoints);
      
      showStatus('Model training and forecasting completed successfully', 'loaded');

    } catch (err) {
      showStatus(`Modeling Error: ${err.message}`, 'idle');
      console.error(err);
    }
  }

  // Helper to generate future calendar date labels based on sample step patterns
  function generateFutureLabels(lastLabel, steps) {
    const labels = [];
    const lastDate = new Date(lastLabel);
    
    // Check if X labels are date strings
    if (isNaN(lastDate.getTime())) {
      // Numerical indices forecast labels
      let lastNum = Number(lastLabel);
      if (isNaN(lastNum)) lastNum = state.cleanedData.length - 1;
      for (let i = 1; i <= steps; i++) {
        labels.push(String(lastNum + i));
      }
      return labels;
    }

    // Attempt to guess date interval (Daily vs Monthly)
    // Check dataset select value or date string format
    const selectVal = datasetSelect.value;
    const isMonthly = selectVal === 'sales_data.csv' || lastLabel.length === 7 || lastLabel.split('-')[2] === '01';

    for (let i = 1; i <= steps; i++) {
      const d = new Date(lastDate);
      if (isMonthly) {
        d.setMonth(lastDate.getMonth() + i);
        // Format YYYY-MM-DD
        labels.push(d.toISOString().split('T')[0].substring(0, 10));
      } else {
        d.setDate(lastDate.getDate() + i);
        labels.push(d.toISOString().split('T')[0]);
      }
    }
    return labels;
  }

  function displayMetrics(metrics, isTestingEval) {
    const scopeStr = isTestingEval ? 'Testing Set' : 'Training Set';
    
    // R2 styling
    metricR2.textContent = metrics.r2;
    metricR2Bar.style.width = `${Math.max(0, Math.min(100, metrics.r2 * 100))}%`;
    metricR2Label.textContent = `Score on ${scopeStr}`;

    // Others
    metricMAE.textContent = metrics.mae.toLocaleString();
    metricMAELabel.textContent = `Mean absolute error on ${scopeStr}`;

    metricRMSE.textContent = metrics.rmse.toLocaleString();
    metricRMSELabel.textContent = `Root mean squared error on ${scopeStr}`;

    metricMSE.textContent = metrics.mse.toLocaleString();
    metricMSELabel.textContent = `Mean squared error on ${scopeStr}`;
  }

  // --- CHART RENDERING (CHART.JS) ---
  function updateChartWithRaw() {
    if (!state.cleanedData || state.cleanedData.length === 0) return;
    
    const labels = state.cleanedData.map(d => d.xLabel);
    const values = state.cleanedData.map(d => d.yValue);

    if (state.chart) {
      state.chart.destroy();
    }

    const ctx = document.getElementById('forecastChart').getContext('2d');
    state.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Actual Values',
          data: values,
          borderColor: 'hsl(180, 85%, 45%)',
          backgroundColor: 'rgba(6, 182, 212, 0.1)',
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.15,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false } // custom HTML legend is used
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: 'hsl(215, 16%, 60%)', font: { family: 'Inter' } }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: 'hsl(215, 16%, 60%)', font: { family: 'Inter' } }
          }
        }
      }
    });
  }

  function renderChart(historicalLabels, Y_actual, Y_train_pred, Y_test_pred, trainSize, forecastLabels, forecastPoints) {
    if (state.chart) {
      state.chart.destroy();
    }

    const allLabels = [...historicalLabels, ...forecastLabels];
    
    // Setup aligned actuals
    const actualDataset = [...Y_actual, ...new Array(forecastLabels.length).fill(null)];
    
    // Setup aligned training predictions
    const trainPredDataset = [
      ...Y_train_pred, 
      ...new Array(historicalLabels.length - trainSize).fill(null), 
      ...new Array(forecastLabels.length).fill(null)
    ];

    // Setup aligned testing predictions (offset by trainSize)
    const testPredDataset = [
      ...new Array(trainSize).fill(null),
      ...Y_test_pred,
      ...new Array(forecastLabels.length).fill(null)
    ];

    // Setup aligned forecasting predictions (offset by historicalLabels)
    const forecastDataset = [
      ...new Array(historicalLabels.length - 1).fill(null),
      Y_actual[historicalLabels.length - 1], // connect last actual point to first forecast point
      ...forecastPoints.map(p => p.y)
    ];

    const ctx = document.getElementById('forecastChart').getContext('2d');
    state.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: allLabels,
        datasets: [
          {
            label: 'Actual',
            data: actualDataset,
            borderColor: 'hsl(180, 85%, 45%)',
            backgroundColor: 'rgba(6, 182, 212, 0.03)',
            borderWidth: 2,
            pointRadius: (context) => {
              // Only draw dots for historical values, not padding nulls
              return context.raw !== null ? 2.5 : 0;
            },
            tension: 0.15,
            fill: false
          },
          {
            label: 'Fitted (Train)',
            data: trainPredDataset,
            borderColor: 'hsl(250, 84%, 68%)',
            borderWidth: 2.5,
            pointRadius: 0,
            tension: 0.15,
            fill: false
          },
          {
            label: 'Fitted (Test)',
            data: testPredDataset,
            borderColor: 'hsl(200, 95%, 65%)',
            borderWidth: 2.5,
            pointRadius: 0,
            tension: 0.15,
            fill: false
          },
          {
            label: 'Forecast',
            data: forecastDataset,
            borderColor: 'hsl(320, 85%, 60%)',
            borderDash: [5, 5],
            borderWidth: 2.5,
            pointRadius: 0,
            tension: 0.1,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: 'rgba(13, 17, 28, 0.9)',
            titleColor: '#fff',
            bodyColor: '#ccc',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            borderWidth: 1,
            bodyFont: { family: 'Inter' },
            titleFont: { family: 'Outfit', weight: 'bold' }
          }
        },
        hover: {
          mode: 'index',
          intersect: false
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.03)' },
            ticks: { color: 'hsl(215, 16%, 60%)', font: { family: 'Inter', size: 10 } }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.03)' },
            ticks: { color: 'hsl(215, 16%, 60%)', font: { family: 'Inter', size: 10 } }
          }
        }
      }
    });
  }

  // --- UI HELPER STATUS STATE ---
  function showStatus(text, type) {
    statusText.textContent = text;
    statusIndicator.className = 'status-indicator ' + type;
  }

});
