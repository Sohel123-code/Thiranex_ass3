const {
  Metrics,
  LinearRegression,
  PolynomialRegression,
  SimpleMovingAverage,
  SingleExponentialSmoothing,
  DoubleExponentialSmoothing
} = require('./models');

console.log("=========================================");
console.log("RUNNING MATHEMATICAL MODELS VALIDATION");
console.log("=========================================");

let testsPassed = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`[PASS] - ${message}`);
    testsPassed++;
  } else {
    console.error(`[FAIL] - ${message}`);
  }
}

// Test 1: Metrics calculations
try {
  const actual = [2.0, 4.0, 5.0, 4.0, 5.0];
  const predicted = [1.8, 3.8, 5.2, 4.1, 4.8];
  
  // Mean = 4.0
  // Sum Total Squares (total deviation from mean) = (2-4)^2 + (4-4)^2 + (5-4)^2 + (4-4)^2 + (5-4)^2 = 4 + 0 + 1 + 0 + 1 = 6
  // Sum Squared Error = (0.2)^2 + (0.2)^2 + (-0.2)^2 + (-0.1)^2 + (0.2)^2 = 0.04 + 0.04 + 0.04 + 0.01 + 0.04 = 0.17
  // MSE = 0.17 / 5 = 0.034
  // RMSE = sqrt(0.034) = 0.18439
  // MAE = (0.2 + 0.2 + 0.2 + 0.1 + 0.2) / 5 = 0.9 / 5 = 0.18
  // R2 = 1 - (0.17 / 6) = 1 - 0.02833 = 0.97167

  const metrics = Metrics.calculate(actual, predicted);
  
  assert(Math.abs(metrics.mae - 0.18) < 1e-4, `MAE calculation matches (Expected: 0.18, Got: ${metrics.mae})`);
  assert(Math.abs(metrics.mse - 0.034) < 1e-4, `MSE calculation matches (Expected: 0.034, Got: ${metrics.mse})`);
  assert(Math.abs(metrics.rmse - Math.sqrt(0.034)) < 1e-4, `RMSE calculation matches (Expected: 0.1844, Got: ${metrics.rmse})`);
  assert(Math.abs(metrics.r2 - 0.9717) < 1e-4, `R² calculation matches (Expected: 0.9717, Got: ${metrics.r2})`);
} catch (err) {
  assert(false, `Metrics calculation failed with error: ${err.message}`);
}

// Test 2: Linear Regression
try {
  const X = [1, 2, 3, 4, 5];
  const Y = [2, 4, 6, 8, 10]; // y = 2x
  const lr = new LinearRegression();
  lr.fit(X, Y);
  
  assert(Math.abs(lr.slope - 2) < 1e-7, `Linear Regression slope matches (Expected: 2, Got: ${lr.slope})`);
  assert(Math.abs(lr.intercept - 0) < 1e-7, `Linear Regression intercept matches (Expected: 0, Got: ${lr.intercept})`);
  
  const preds = lr.predict([6, 7]);
  assert(Math.abs(preds[0] - 12) < 1e-7 && Math.abs(preds[1] - 14) < 1e-7, `Linear Regression predictions match`);
  
  const forecast = lr.forecast(5, 2);
  assert(forecast[0].x === 6 && Math.abs(forecast[0].y - 12) < 1e-7, `Linear Regression forecasting step 1`);
  assert(forecast[1].x === 7 && Math.abs(forecast[1].y - 14) < 1e-7, `Linear Regression forecasting step 2`);
} catch (err) {
  assert(false, `Linear Regression failed with error: ${err.message}`);
}

// Test 3: Polynomial Regression (Quadratic)
try {
  const X = [1, 2, 3, 4];
  const Y = [1, 4, 9, 16]; // y = x^2
  const poly = new PolynomialRegression(2);
  poly.fit(X, Y);
  
  // Coefficients should be c0 = 0, c1 = 0, c2 = 1 (approx)
  assert(Math.abs(poly.coeffs[0]) < 1e-7, `Quadratic coefficient c0 is approx 0 (Got: ${poly.coeffs[0]})`);
  assert(Math.abs(poly.coeffs[1]) < 1e-7, `Quadratic coefficient c1 is approx 0 (Got: ${poly.coeffs[1]})`);
  assert(Math.abs(poly.coeffs[2] - 1) < 1e-7, `Quadratic coefficient c2 is approx 1 (Got: ${poly.coeffs[2]})`);

  const preds = poly.predict([5]);
  assert(Math.abs(preds[0] - 25) < 1e-7, `Polynomial prediction at x=5 is 25 (Got: ${preds[0]})`);
} catch (err) {
  assert(false, `Polynomial Regression failed with error: ${err.message}`);
}

// Test 4: Simple Moving Average (SMA)
try {
  const Y = [10, 20, 30, 40, 50]; // SMA window = 3
  const sma = new SimpleMovingAverage(3);
  sma.fit(null, Y);
  
  const preds = sma.predict(null);
  // SMA:
  // idx 0: avg(10) = 10
  // idx 1: avg(10, 20) = 15
  // idx 2: avg(10, 20, 30) = 20
  // idx 3: avg(20, 30, 40) = 30
  // idx 4: avg(30, 40, 50) = 40
  assert(Math.abs(preds[0] - 10) < 1e-7, `SMA prediction idx 0 matches`);
  assert(Math.abs(preds[1] - 15) < 1e-7, `SMA prediction idx 1 matches`);
  assert(Math.abs(preds[2] - 20) < 1e-7, `SMA prediction idx 2 matches`);
  assert(Math.abs(preds[3] - 30) < 1e-7, `SMA prediction idx 3 matches`);
  assert(Math.abs(preds[4] - 40) < 1e-7, `SMA prediction idx 4 matches`);

  // Forecast:
  // Rolling SMA: last window is [30, 40, 50]
  // step 1 forecast: avg(30, 40, 50) = 40 -> rolling history becomes [..., 30, 40, 50, 40]
  // step 2 forecast: avg(40, 50, 40) = 43.33333
  const forecast = sma.forecast(5, 2);
  assert(Math.abs(forecast[0].y - 40) < 1e-7, `SMA Forecast step 1 is 40`);
  assert(Math.abs(forecast[1].y - 43.33333) < 1e-5, `SMA Forecast step 2 is 43.33333`);
} catch (err) {
  assert(false, `Simple Moving Average failed with error: ${err.message}`);
}

// Test 5: Exponential Smoothing (Single)
try {
  const Y = [10, 20, 30]; // alpha = 0.5
  const ses = new SingleExponentialSmoothing(0.5);
  ses.fit(null, Y);
  
  const preds = ses.predict(null);
  // SES:
  // s0 = Y[0] = 10
  // s1 = 0.5 * Y[1] + 0.5 * s0 = 0.5 * 20 + 0.5 * 10 = 15
  // s2 = 0.5 * Y[2] + 0.5 * s1 = 0.5 * 30 + 0.5 * 15 = 22.5
  assert(Math.abs(preds[0] - 10) < 1e-7, `SES fitted idx 0 matches`);
  assert(Math.abs(preds[1] - 15) < 1e-7, `SES fitted idx 1 matches`);
  assert(Math.abs(preds[2] - 22.5) < 1e-7, `SES fitted idx 2 matches`);
  
  const forecast = ses.forecast(3, 2);
  assert(Math.abs(forecast[0].y - 22.5) < 1e-7, `SES Forecast step 1 is flat at last level (22.5)`);
  assert(Math.abs(forecast[1].y - 22.5) < 1e-7, `SES Forecast step 2 is flat at last level (22.5)`);
} catch (err) {
  assert(false, `Single Exponential Smoothing failed with error: ${err.message}`);
}

// Test 6: Double Exponential Smoothing (Holt's Linear)
try {
  const Y = [10, 12, 14, 16]; // alpha = 0.5, beta = 0.5
  const des = new DoubleExponentialSmoothing(0.5, 0.5);
  des.fit(null, Y);
  
  // Verification check: ensure double exponential smoothing works and outputs numbers
  const preds = des.predict(null);
  assert(preds.length === 4, `DES outputs fitted values for all indices`);
  
  const forecast = des.forecast(4, 2);
  assert(forecast.length === 2, `DES outputs forecasted values`);
  assert(!isNaN(forecast[0].y) && !isNaN(forecast[1].y), `DES forecasts are valid numbers`);
} catch (err) {
  assert(false, `Double Exponential Smoothing failed with error: ${err.message}`);
}

console.log("=========================================");
console.log(`VALIDATION COMPLETED: ${testsPassed} / ${totalTests} TESTS PASSED`);
console.log("=========================================");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}
