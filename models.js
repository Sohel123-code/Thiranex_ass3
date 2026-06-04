/**
 * Mathematical Models for Predictive Analytics
 */

// 1. Helper Matrix Solver for Polynomial Regression (Gaussian Elimination with pivoting)
function solveGaussian(A, b) {
  const n = b.length;
  const M = [];
  for (let i = 0; i < n; i++) {
    M[i] = [...A[i], b[i]];
  }

  for (let i = 0; i < n; i++) {
    // Find pivot row
    let maxEl = Math.abs(M[i][i]);
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > maxEl) {
        maxEl = Math.abs(M[k][i]);
        maxRow = k;
      }
    }

    // Swap row
    if (maxRow !== i) {
      const temp = M[i];
      M[i] = M[maxRow];
      M[maxRow] = temp;
    }

    // Singular check
    if (Math.abs(M[i][i]) < 1e-12) {
      throw new Error("Matrix is singular or near-singular. Cannot fit polynomial.");
    }

    // Eliminate below
    for (let k = i + 1; k < n; k++) {
      const c = -M[k][i] / M[i][i];
      for (let j = i; j < n + 1; j++) {
        if (i === j) {
          M[k][j] = 0;
        } else {
          M[k][j] += c * M[i][j];
        }
      }
    }
  }

  // Back substitution
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    x[i] = M[i][n] / M[i][i];
    for (let k = i - 1; k >= 0; k--) {
      M[k][n] -= M[k][i] * x[i];
    }
  }
  return x;
}

// 2. Metrics Calculator
const Metrics = {
  calculate(actual, predicted) {
    if (actual.length !== predicted.length || actual.length === 0) {
      return { r2: 0, mse: 0, rmse: 0, mae: 0 };
    }
    const n = actual.length;
    let sumActual = 0;
    let sumSqErr = 0;
    let sumAbsErr = 0;

    for (let i = 0; i < n; i++) {
      sumActual += actual[i];
      const err = actual[i] - predicted[i];
      sumSqErr += err * err;
      sumAbsErr += Math.abs(err);
    }

    const meanActual = sumActual / n;
    let sumTotalSq = 0;
    for (let i = 0; i < n; i++) {
      const diff = actual[i] - meanActual;
      sumTotalSq += diff * diff;
    }

    const mse = sumSqErr / n;
    const rmse = Math.sqrt(mse);
    const mae = sumAbsErr / n;
    
    // Check if sumTotalSq is zero (e.g. constant data series)
    const r2 = sumTotalSq === 0 ? 0 : 1 - (sumSqErr / sumTotalSq);

    return {
      mse: Number(mse.toFixed(4)),
      rmse: Number(rmse.toFixed(4)),
      mae: Number(mae.toFixed(4)),
      r2: Number(r2.toFixed(4))
    };
  }
};

// 3. Linear Regression Model
class LinearRegression {
  constructor() {
    this.slope = 0;
    this.intercept = 0;
  }

  fit(X, Y) {
    const n = X.length;
    if (n === 0) return;

    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;

    for (let i = 0; i < n; i++) {
      sumX += X[i];
      sumY += Y[i];
      sumXY += X[i] * Y[i];
      sumXX += X[i] * X[i];
    }

    const denom = n * sumXX - sumX * sumX;
    if (denom === 0) {
      this.slope = 0;
      this.intercept = sumY / n;
    } else {
      this.slope = (n * sumXY - sumX * sumY) / denom;
      this.intercept = (sumY - this.slope * sumX) / n;
    }
  }

  predict(X) {
    return X.map(x => this.slope * x + this.intercept);
  }

  forecast(lastX, steps) {
    const predictions = [];
    let currentX = lastX;
    for (let i = 1; i <= steps; i++) {
      currentX += 1;
      predictions.push({
        x: currentX,
        y: this.slope * currentX + this.intercept
      });
    }
    return predictions;
  }
}

// 4. Polynomial Regression Model
class PolynomialRegression {
  constructor(degree = 2) {
    this.degree = degree;
    this.coeffs = [];
  }

  fit(X, Y) {
    const n = X.length;
    const m = this.degree + 1;
    if (n < m) {
      throw new Error(`Insufficient data points (${n}) to fit polynomial of degree ${this.degree}`);
    }

    // Create A and b matrix
    const A = [];
    const b = new Array(m).fill(0);

    for (let i = 0; i < m; i++) {
      A[i] = new Array(m).fill(0);
      for (let j = 0; j < m; j++) {
        // Sum x^(i+j)
        let sumPower = 0;
        for (let k = 0; k < n; k++) {
          sumPower += Math.pow(X[k], i + j);
        }
        A[i][j] = sumPower;
      }

      // Sum y * x^i
      let sumYPower = 0;
      for (let k = 0; k < n; k++) {
        sumYPower += Y[k] * Math.pow(X[k], i);
      }
      b[i] = sumYPower;
    }

    this.coeffs = solveGaussian(A, b);
  }

  predict(X) {
    return X.map(x => {
      let val = 0;
      for (let i = 0; i < this.coeffs.length; i++) {
        val += this.coeffs[i] * Math.pow(x, i);
      }
      return val;
    });
  }

  forecast(lastX, steps) {
    const predictions = [];
    let currentX = lastX;
    for (let i = 1; i <= steps; i++) {
      currentX += 1;
      let val = 0;
      for (let j = 0; j < this.coeffs.length; j++) {
        val += this.coeffs[j] * Math.pow(currentX, j);
      }
      predictions.push({
        x: currentX,
        y: val
      });
    }
    return predictions;
  }
}

// 5. Simple Moving Average (SMA) Model (Time-Series)
class SimpleMovingAverage {
  constructor(windowSize = 5) {
    this.windowSize = windowSize;
    this.history = [];
  }

  fit(X, Y) {
    // For moving average, we store Y to compute rolling averages
    this.history = [...Y];
  }

  predict(X) {
    // Generate SMA values corresponding to index of X
    const predictions = [];
    const W = this.windowSize;

    for (let i = 0; i < this.history.length; i++) {
      if (i < W - 1) {
        // Not enough data for the full window, use average of whatever is available
        const sub = this.history.slice(0, i + 1);
        const sum = sub.reduce((a, b) => a + b, 0);
        predictions.push(sum / sub.length);
      } else {
        const sub = this.history.slice(i - W + 1, i + 1);
        const sum = sub.reduce((a, b) => a + b, 0);
        predictions.push(sum / W);
      }
    }
    return predictions;
  }

  forecast(lastX, steps) {
    const predictions = [];
    const rollingHistory = [...this.history];
    const W = this.windowSize;
    let currentX = lastX;

    for (let i = 1; i <= steps; i++) {
      currentX += 1;
      // Get last W points from rollingHistory
      const startIdx = Math.max(0, rollingHistory.length - W);
      const sub = rollingHistory.slice(startIdx);
      const avg = sub.reduce((a, b) => a + b, 0) / sub.length;
      
      predictions.push({ x: currentX, y: avg });
      rollingHistory.push(avg); // Feed-forward predicted value to forecast next steps
    }
    return predictions;
  }
}

// 6. Single Exponential Smoothing (SES) Model (Time-Series)
class SingleExponentialSmoothing {
  constructor(alpha = 0.3) {
    this.alpha = alpha;
    this.level = 0;
    this.history = [];
  }

  fit(X, Y) {
    this.history = [...Y];
    if (Y.length === 0) return;

    // Smoothed values sequence
    const s = new Array(Y.length);
    s[0] = Y[0];
    const a = this.alpha;

    for (let i = 1; i < Y.length; i++) {
      s[i] = a * Y[i] + (1 - a) * s[i - 1];
    }
    this.level = s[s.length - 1];
    this.fitted = s;
  }

  predict(X) {
    // For training data, return the fitted smoothed values
    return this.fitted || new Array(X.length).fill(this.level);
  }

  forecast(lastX, steps) {
    const predictions = [];
    let currentX = lastX;
    // SES forecast is flat (constant level) for all future periods
    for (let i = 1; i <= steps; i++) {
      currentX += 1;
      predictions.push({ x: currentX, y: this.level });
    }
    return predictions;
  }
}

// 7. Double Exponential Smoothing (Holt's Linear) Model (Time-Series)
class DoubleExponentialSmoothing {
  constructor(alpha = 0.3, beta = 0.2) {
    this.alpha = alpha; // level smoothing factor
    this.beta = beta;   // trend smoothing factor
    this.level = 0;
    this.trend = 0;
    this.fitted = [];
  }

  fit(X, Y) {
    const n = Y.length;
    if (n < 2) {
      this.level = Y[0] || 0;
      this.trend = 0;
      this.fitted = Y;
      return;
    }

    const levels = new Array(n);
    const trends = new Array(n);
    const fitted = new Array(n);

    // Initializations
    levels[0] = Y[0];
    trends[0] = Y[1] - Y[0];
    fitted[0] = Y[0];

    const a = this.alpha;
    const b = this.beta;

    for (let i = 1; i < n; i++) {
      levels[i] = a * Y[i] + (1 - a) * (levels[i - 1] + trends[i - 1]);
      trends[i] = b * (levels[i] - levels[i - 1]) + (1 - b) * trends[i - 1];
      
      // Predicted value at index i is level[i-1] + trend[i-1]
      fitted[i] = levels[i - 1] + trends[i - 1];
    }
    
    // For index 0, it's just fitted as Y[0] or levels[0]. Let's make fitted[0] = Y[0].
    fitted[0] = Y[0];

    this.level = levels[n - 1];
    this.trend = trends[n - 1];
    this.fitted = fitted;
  }

  predict(X) {
    return this.fitted;
  }

  forecast(lastX, steps) {
    const predictions = [];
    let currentX = lastX;
    // Holt's linear trend forecast: F_{t+h} = L_t + h * T_t
    for (let h = 1; h <= steps; h++) {
      currentX += 1;
      const forecastVal = this.level + h * this.trend;
      predictions.push({ x: currentX, y: forecastVal });
    }
    return predictions;
  }
}

// Export models for testing and usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    Metrics,
    LinearRegression,
    PolynomialRegression,
    SimpleMovingAverage,
    SingleExponentialSmoothing,
    DoubleExponentialSmoothing
  };
}
