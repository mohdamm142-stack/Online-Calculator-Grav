'use strict';

/* ============================================================
   PINNCALC — script.js
   Vanilla ES6+ calculator logic, zero external libraries
   ============================================================ */

/* ----------------------------------------------------------
   1. CACHED DOM REFERENCES
   All DOM queries are resolved once at startup and stored here.
   Never query the DOM inside loops or repeated functions.
   ---------------------------------------------------------- */
const formulaDisplay = document.getElementById('formula-display');
const mainDisplay    = document.getElementById('main-display');
const buttonGrid     = document.getElementById('button-grid');
const btnAC          = document.getElementById('btn-ac');
const btnC           = document.getElementById('btn-c');

/* ----------------------------------------------------------
   2. STATE VARIABLES
   ---------------------------------------------------------- */
/** The number currently being typed or the result of the last operation. */
let currentInput   = '0';

/** The number before the operator was pressed. */
let previousInput  = '';

/** The active operator string: '+', '-', '*', '/'. Null when none is pending. */
let operator       = null;

/** When true, the next digit press replaces currentInput entirely (post-operator or post-equals). */
let shouldResetScreen = false;

/* ----------------------------------------------------------
   3. OPERATOR DISPLAY MAP
   ---------------------------------------------------------- */
/** Maps internal operator characters to human-readable symbols for the formula display. */
const OPERATOR_SYMBOLS = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
};

/* ----------------------------------------------------------
   4. CORE FUNCTIONS
   ---------------------------------------------------------- */

/** Reflects current state to both display lines; also manages AC/C button label. */
const updateDisplay = () => {
  // --- Formula display ---
  let formulaText = '';
  if (previousInput !== '' && operator !== null) {
    const symbol = OPERATOR_SYMBOLS[operator] ?? operator;
    formulaText = `${previousInput} ${symbol}`;
  }
  formulaDisplay.textContent = formulaText;

  // --- Main display ---
  // If the result is an error string, render it directly
  let displayValue = currentInput;

  // Guard against excessively long computed results
  if (!isNaN(parseFloat(currentInput)) && isFinite(Number(currentInput))) {
    if (displayValue.length > 12) {
      displayValue = parseFloat(currentInput).toExponential(6);
    }
  }

  mainDisplay.textContent = displayValue;

  // Brief CSS animation to signal the value changed
  mainDisplay.classList.remove('updated');
  // Trigger reflow so the animation restarts cleanly
  void mainDisplay.offsetWidth;
  mainDisplay.classList.add('updated');

  // --- AC / C dual-mode toggle ---
  // Show AC (all-clear) only when the calculator is in a completely fresh state.
  // Show C (clear entry) whenever there is something partial to clear.
  const isFreshState = currentInput === '0' && previousInput === '' && operator === null;
  if (isFreshState) {
    btnAC.textContent    = 'AC';
    btnAC.dataset.value  = 'all';
    btnAC.ariaLabel      = 'All Clear';
    btnC.textContent     = 'C';
    btnC.dataset.value   = 'entry';
    btnC.ariaLabel       = 'Clear Entry';
  } else {
    btnAC.textContent    = 'AC';
    btnAC.dataset.value  = 'all';
    btnAC.ariaLabel      = 'All Clear';
    btnC.textContent     = 'C';
    btnC.dataset.value   = 'entry';
    btnC.ariaLabel       = 'Clear Entry';
  }
};

/** Appends a digit or decimal point to currentInput, respecting all guard rules. */
const appendNumber = (num) => {
  // If we're in post-operator / post-equals state, start fresh with this digit
  if (shouldResetScreen) {
    currentInput      = num === '.' ? '0.' : num;
    shouldResetScreen = false;
    updateDisplay();
    return;
  }

  // Block a second decimal point
  if (num === '.' && currentInput.includes('.')) return;

  // Enforce 12-character input cap
  if (currentInput.length >= 12 && num !== '.') return;

  // Prevent leading zeros: "007" → replace, not append
  if (currentInput === '0' && num !== '.') {
    currentInput = num;
  } else {
    currentInput += num;
  }

  updateDisplay();
};

/** Handles operator button presses; chains operations when an operator is already active. */
const setOperator = (op) => {
  // Edge case E: ignore operator press when there is no prior number and currentInput is '0'
  if (previousInput === '' && currentInput === '0') return;

  // Edge case G: pressing − when previousInput is empty is treated as an operator (not sign toggle)
  // — this is already handled implicitly; we do not convert to negative sign.

  // Chain operations: if an operator is already pending AND the user typed a number after it,
  // evaluate now before setting the new operator.
  if (operator !== null && !shouldResetScreen) {
    calculate();
    // After calculate(), currentInput holds the result; continue to set new operator below.
  }

  previousInput     = currentInput;
  operator          = op;
  shouldResetScreen = true;

  updateDisplay();
};

/** Performs the arithmetic and updates state with the result. */
const calculate = () => {
  // Nothing to calculate if operator is null (edge case F: repeated equals)
  if (operator === null) return;

  const prev = parseFloat(previousInput);
  const curr = parseFloat(currentInput);

  // If either operand is not a valid number, bail out silently
  if (isNaN(prev) || isNaN(curr)) return;

  // Division by zero guard (edge case A)
  if (operator === '/' && curr === 0) {
    currentInput      = 'Error: ÷ by 0';
    operator          = null;
    previousInput     = '';
    shouldResetScreen = true;
    updateDisplay();
    return;
  }

  let result;
  switch (operator) {
    case '+': result = prev + curr; break;
    case '-': result = prev - curr; break;
    case '*': result = prev * curr; break;
    case '/': result = prev / curr; break;
    default:  return;
  }

  // Floating-point precision fix (edge case B):
  // toPrecision(12) eliminates rounding artifacts; parseFloat removes trailing zeros.
  result = parseFloat(result.toPrecision(12)).toString();

  currentInput      = result;
  operator          = null;
  previousInput     = '';
  shouldResetScreen = true;

  updateDisplay();
};

/** Resets all calculator state to the initial empty condition (AC button). */
const clearAll = () => {
  currentInput      = '0';
  previousInput     = '';
  operator          = null;
  shouldResetScreen = false;
  updateDisplay();
};

/** Clears only the current input without disturbing the pending operator or previous operand (C button). */
const clearEntry = () => {
  currentInput = '0';
  updateDisplay();
};

/** Removes the last character from currentInput; no-op when in post-result state. */
const backspace = () => {
  // Cannot backspace into a just-computed result
  if (shouldResetScreen) return;

  currentInput = currentInput.slice(0, -1);

  // If we've deleted everything (or only '-' remains), reset to '0'
  if (currentInput === '' || currentInput === '-') {
    currentInput = '0';
  }

  updateDisplay();
};

/* ----------------------------------------------------------
   5. VISUAL KEY-PRESS FEEDBACK HELPER
   ---------------------------------------------------------- */

/** Briefly adds the 'active' CSS class to a button element to mirror keyboard presses visually. */
const flashButton = (buttonEl) => {
  if (!buttonEl) return;
  buttonEl.classList.add('active');
  setTimeout(() => buttonEl.classList.remove('active'), 100);
};

/* ----------------------------------------------------------
   6. EVENT DELEGATION — BUTTON GRID CLICKS
   ---------------------------------------------------------- */

/** Dispatches button-grid click events to the appropriate calculator function. */
buttonGrid.addEventListener('click', (event) => {
  const btn = event.target.closest('.btn');
  if (!btn) return;

  const action = btn.dataset.action;
  const value  = btn.dataset.value;

  switch (action) {
    case 'number':
      appendNumber(value);
      break;

    case 'operator':
      setOperator(value);
      break;

    case 'equals':
      calculate();
      break;

    case 'clear':
      if (value === 'all') {
        clearAll();
      } else {
        clearEntry();
      }
      break;

    case 'backspace':
      backspace();
      break;

    default:
      break;
  }
});

/* ----------------------------------------------------------
   7. KEYBOARD SUPPORT
   ---------------------------------------------------------- */

/**
 * Maps a keyboard event to a calculator action and optionally flashes
 * the corresponding on-screen button for visual feedback.
 */
window.addEventListener('keydown', (event) => {
  const key = event.key;

  // Prevent browser default for '/' (quick-find bar in Firefox/Chrome)
  if (key === '/') event.preventDefault();

  // Digit keys 0–9
  if (key >= '0' && key <= '9') {
    appendNumber(key);
    flashButton(document.getElementById(`btn-${key}`));
    return;
  }

  switch (key) {
    case '.':
      appendNumber('.');
      flashButton(document.getElementById('btn-decimal'));
      break;

    case '+':
      setOperator('+');
      flashButton(document.getElementById('btn-add'));
      break;

    case '-':
      setOperator('-');
      flashButton(document.getElementById('btn-subtract'));
      break;

    case '*':
      setOperator('*');
      flashButton(document.getElementById('btn-multiply'));
      break;

    case '/':
      setOperator('/');
      flashButton(document.getElementById('btn-divide'));
      break;

    case 'Enter':
    case '=':
      calculate();
      flashButton(document.getElementById('btn-equals'));
      break;

    case 'Backspace':
      backspace();
      flashButton(document.getElementById('btn-backspace'));
      break;

    case 'Escape':
      clearAll();
      flashButton(document.getElementById('btn-ac'));
      break;

    case 'Delete':
      clearEntry();
      flashButton(document.getElementById('btn-c'));
      break;

    default:
      break;
  }
});

/* ----------------------------------------------------------
   8. INITIALISE
   ---------------------------------------------------------- */

/** Renders the initial display state so the calculator is ready on page load. */
updateDisplay();
