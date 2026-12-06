window.addEventListener('DOMContentLoaded', () => {
  initializeBoard();

  document.querySelector('#start').addEventListener('click', () => {
    document.querySelectorAll('.setup').forEach(item => {
      item.classList.add('hidden');
    });

    const board = new Board();

    const evaluationConfig = document.querySelector('input[name="difficulty"]:checked').dataset;
    document.querySelector('#difficulty').textContent = evaluationConfig.displayName;

    const userIsBlack = document.querySelector('input[name="playerColor"]:checked').dataset.playerIsBlack === "true";
    document.querySelector('#user').classList.toggle('black', userIsBlack);
    document.querySelector('#user').classList.toggle('white', !userIsBlack);
    document.querySelector('#bot').classList.toggle('black', !userIsBlack);
    document.querySelector('#bot').classList.toggle('white', userIsBlack);

    const minimax = new Minimax(evaluationConfig.lookahead, evaluationConfig.score, evaluationConfig.mobility, evaluationConfig.stability);
    window.gameController = new GameController(userIsBlack, board, minimax);

    handleTurn();

    document.querySelectorAll('.game').forEach(item => {
      item.classList.remove('hidden');
    });
  });

  document.querySelector('#board').addEventListener('click', event => {
    if (!window.gameController || !window.gameController.isUserTurn) return;
    const cell = event.target.closest('.cell');
    if (!cell || !event.currentTarget.contains(cell) || !cell.classList.contains('legal')) return;

    OthelloRules.applyMove(window.gameController.board, BigInt(cell.dataset.mask));
    handleTurn();
  });

  document.querySelector('#quit').addEventListener('click', () => {
    document.querySelectorAll('.game').forEach(item => {
      item.classList.add('hidden');
    });

    window.gameController = null;

    document.querySelectorAll('.setup').forEach(item => {
      item.classList.remove('hidden');
    });
  });
});

function initializeBoard() {
  const cells = document.querySelector('#cells');

  cells.replaceChildren();

  for (let i = 0; i < 8; i++) {
    const rowContainer = document.createElement('li');

    const row = document.createElement('ul');
    row.classList.add('row');

    for (let j = 0; j < 8; j++) {
      const cell = document.createElement('li');
      cell.classList.add('cell');
      cell.dataset.mask = (1n << BigInt(i * 8 + j)).toString();

      const disc = document.createElement('div');
      disc.classList.add('disc');

      cell.appendChild(disc);
      row.appendChild(cell);
    }

    rowContainer.appendChild(row);
    cells.appendChild(rowContainer);
  }
}

async function updateGameBoard() {
  const blackScore = window.gameController.board.blackScore;
  const whiteScore = window.gameController.board.whiteScore;
  const userIsBlack = window.gameController.userIsBlack;
  document.querySelector('#userScore').textContent = userIsBlack ? blackScore : whiteScore;
  document.querySelector('#botScore').textContent = userIsBlack ? whiteScore : blackScore;
  document.querySelector('#userStability').textContent = userIsBlack ? window.gameController.board.blackStability : window.gameController.board.whiteStability;
  document.querySelector('#botStability').textContent = userIsBlack ? window.gameController.board.whiteStability : window.gameController.board.blackStability;
  document.querySelector('#userMobility').textContent = userIsBlack ? window.gameController.board.blackMobility : window.gameController.board.whiteMobility;
  document.querySelector('#botMobility').textContent = userIsBlack ? window.gameController.board.whiteMobility : window.gameController.board.blackMobility;
  const blackDiscs = BigInt(window.gameController.board.blackDiscs);
  const whiteDiscs = BigInt(window.gameController.board.whiteDiscs);
  const legalMoves = BigInt(window.gameController.board.legalMoves);
  document.querySelectorAll('.cell').forEach(cell => {
    const bit = BigInt(cell.dataset.mask);
    cell.classList.toggle('white', (whiteDiscs & bit) !== 0n);
    cell.classList.toggle('black', (blackDiscs & bit) !== 0n);
    cell.classList.toggle('legal', (legalMoves & bit) !== 0n && window.gameController.isUserTurn);
  });
  await yieldToMain();
}

function yieldToMain() {
  if (globalThis.scheduler?.yield) {
    return scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function handleTurn() {
  await updateGameBoard();
  const { board, minimax } = window.gameController;
  if (board.gameOver) {
    alert("Game over!");
  } else if (board.legalMoves === 0n) {
    const player = window.gameController.isUserTurn ? "You" : "Your opponent";
    alert(`${player} didn't have any valid moves. Skipping that turn.`);
    OthelloRules.pass(board);
    handleTurn();
  } else if (!window.gameController.isUserTurn) {
    const move = minimax.getMove(board, window.gameController.board.blacksTurn)
    if (move != 0n) OthelloRules.applyMove(board, move);
    handleTurn();
  }
}

class GameController {
  constructor(userIsBlack, board, minimax) {
    this.userIsBlack = userIsBlack;
    this.board = board;
    this.minimax = minimax;
  }

  get isUserTurn() {
    return this.userIsBlack === this.board.blacksTurn;
  }
}

class Board {
  constructor() {
    this.blacksTurn = true;
    this.blackDiscs = (1n << 28n) | (1n << 35n);
    this.whiteDiscs = (1n << 27n) | (1n << 36n);
  }

  get currentPlayerDiscs() {
    return this.blacksTurn ? this.blackDiscs : this.whiteDiscs;
  }

  get nextPlayerDiscs() {
    return this.blacksTurn ? this.whiteDiscs : this.blackDiscs;
  }

  get legalMoves() {
    return OthelloRules.getLegalMoves(this.currentPlayerDiscs, this.nextPlayerDiscs);
  }

  get gameOver() {
    return OthelloRules.isGameOver(this.blackDiscs, this.whiteDiscs);
  }

  // Positive favors black
  get scoreDiff() {
    return this.blackScore - this.whiteScore;
  }

  get blackScore() {
    let count = 0;
    let blackDiscs = this.blackDiscs;
    while (blackDiscs > 0n) {
      blackDiscs &= blackDiscs - 1n;
      count++;
    }
    return count;
  }

  get whiteScore() {
    let count = 0;
    let whiteDiscs = this.whiteDiscs;
    while (whiteDiscs > 0n) {
      whiteDiscs &= whiteDiscs - 1n;
      count++;
    }
    return count;
  }

  // Positive favors black
  get stabilityDiff() {
    return this.blackStability - this.whiteStability;
  }

  get blackStability() {
    let count = 0;
    let stableDiscs = OthelloRules.getStableDiscs(this);
    let blackStableDiscs = this.blackDiscs & stableDiscs;
    while (blackStableDiscs > 0n) {
      blackStableDiscs &= blackStableDiscs - 1n;
      count++;
    }
    return count;
  }

  get whiteStability() {
    let count = 0;
    let stableDiscs = OthelloRules.getStableDiscs(this);
    let whiteStableDiscs = this.whiteDiscs & stableDiscs;
    while (whiteStableDiscs > 0n) {
      whiteStableDiscs &= whiteStableDiscs - 1n;
      count++;
    }
    return count;
  }

  // Positive favors black
  get mobilityDiff() {
    return this.blackMobility - this.whiteMobility;
  }

  get blackMobility() {
    let count = 0;
    let blackLegalMoves = OthelloRules.getLegalMoves(this.blackDiscs, this.whiteDiscs);
    while (blackLegalMoves > 0n) {
      blackLegalMoves &= blackLegalMoves - 1n;
      count++;
    }
    return count;
  }

  get whiteMobility() {
    let count = 0;
    let whiteLegalMoves = OthelloRules.getLegalMoves(this.whiteDiscs, this.blackDiscs);
    while (whiteLegalMoves > 0n) {
      whiteLegalMoves &= whiteLegalMoves - 1n;
      count++;
    }
    return count;
  }

  clone() {
    const clone = new Board();
    clone.blacksTurn = this.blacksTurn;
    clone.blackDiscs = this.blackDiscs;
    clone.whiteDiscs = this.whiteDiscs;
    return clone;
  }

  get key() {
    const turnBit = this.blacksTurn ? 1n : 0n;
    return (turnBit << 128n) | (this.blackDiscs << 64n) | this.whiteDiscs;
  }
}

class Minimax {
  constructor(lookahead, scoreWeight, mobilityWeight, stabilityWeight) {
    this.lookahead = Number(lookahead);
    this.scoreWeight = Number(scoreWeight);
    this.mobilityWeight = Number(mobilityWeight);
    this.stabilityWeight = Number(stabilityWeight);
    this.evaluationCache = new Map();
  }

  getMove(board) {
    const legalMoves = this.maskToArray(OthelloRules.getLegalMoves(board.currentPlayerDiscs, board.nextPlayerDiscs));

    if (legalMoves.length === 0) return 0n;
    if (legalMoves.length === 1) return legalMoves[0];

    let bestMoves = {
      evaluation: null,
      hashes: new Set(),
    };

    legalMoves.forEach(moveHash => {
      const boardClone = board.clone();
      OthelloRules.applyMove(boardClone, moveHash);
      const evaluation = this.minimax(boardClone, this.lookahead);
      
      if (bestMoves.evaluation === null || (board.blacksTurn ? evaluation > bestMoves.evaluation : evaluation < bestMoves.evaluation)) {
        bestMoves = {
          hashes: new Set([moveHash]),
          evaluation: evaluation,
        };
      } else if (evaluation === bestMoves.evaluation) {
        bestMoves.hashes.add(moveHash);
      }
    });

    const bestMoveArray = [...bestMoves.hashes];

    // Somewhat random; deterministic for reapeating games while debugging
    const chosenMove = bestMoveArray[Number(board.key % BigInt(bestMoveArray.length))];

    return chosenMove;
  }


  // Returns an outcome
  minimax(board, depth) {
    if (depth <= 0 || OthelloRules.isGameOver(board.blackDiscs, board.whiteDiscs)) { // TODO: Just send in board
      return this.evaluateBoard(board);
    }

    const legalMoves = OthelloRules.getLegalMoves(board.currentPlayerDiscs, board.nextPlayerDiscs);
    if (legalMoves === 0n) {
      const boardClone = board.clone();
      OthelloRules.pass(boardClone);
      return this.minimax(boardClone, depth);
    } else {
      let bestEvaluation = null;
      this.maskToArray(legalMoves).forEach(move => {
        const boardClone = board.clone();
        OthelloRules.applyMove(boardClone, move);
        const currentEvaluation = this.minimax(boardClone, depth - 1);
        if (bestEvaluation === null || (board.blacksTurn ? currentEvaluation > bestEvaluation : currentEvaluation < bestEvaluation)) {
          bestEvaluation = currentEvaluation;
        }
      });
      return bestEvaluation;
    }
  }

  maskToArray(mask) {
    const activeMoves = [];
    // Extract every individual bit mask
    while (mask > 0n) {
      const lowestBit = mask & -mask;
      activeMoves.push(lowestBit);
      mask ^= lowestBit; // Clear the bit we just saved
    }
    return activeMoves;
  }

  evaluateBoard(board) {
    const boardKey = board.key;
    const cached = this.evaluationCache.get(boardKey);
    if (cached !== undefined) return cached;


    // TODO: Add early exit if either color's stable discs exceeds 32
    // Can be optimized to only do a partial stable disc check.
    // For instance, if there's 32 in sight of an empty square, no need to keep checking.
    if (OthelloRules.isGameOver(board.blackDiscs, board.whiteDiscs)) {
      return board.blackScore > board.whiteScore ? Infinity :
             board.whiteScore > board.blackScore ? -Infinity :
             0;
    }

    const emptyDiscs = 64 - board.blackScore - board.whiteScore;
    const gameRemaining = emptyDiscs / 60; // Doesn't account for games ending early;

    const scoreValue = board.scoreDiff * this.scoreWeight * (1 - gameRemaining);
    const mobilityValue = board.mobilityDiff * this.mobilityWeight * gameRemaining;
    const stabilityValue = board.stabilityDiff * this.stabilityWeight * gameRemaining;
    const value = scoreValue + mobilityValue + stabilityValue;

    this.evaluationCache.set(boardKey, value);

    return value;
  }
}

const OthelloRules = {
  MASK_64: 0xFFFFFFFFFFFFFFFFn,

  AvoidFileA: 0xFEFEFEFEFEFEFEFEn,
  AvoidFileH: 0x7F7F7F7F7F7F7F7Fn,

  getLegalMoves(currentColor, nextColor) {
    const emptySquares = ~(currentColor | nextColor) & this.MASK_64;
    let legalMoves = 0n;

    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, 1, this.AvoidFileA);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, -1, this.AvoidFileH);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, 8, this.MASK_64);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, -8, this.MASK_64);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, 7, this.AvoidFileH);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, 9, this.AvoidFileA);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, -7, this.AvoidFileA);
    legalMoves |= this.generateDirectionalMoves(currentColor, nextColor, emptySquares, -9, this.AvoidFileH);

    return legalMoves;
  },

  isGameOver(playerOne, playerTwo) {
    const playerOneLegalMoves = this.getLegalMoves(playerOne, playerTwo);
    const playerTwoLegalMoves = this.getLegalMoves(playerTwo, playerOne);

    return (playerOneLegalMoves | playerTwoLegalMoves) === 0n;
  },

  applyMove(board, move) {
    // Validate exactly one bit is set.
    if (move === 0n || (move & (move - 1n)) !== 0n) {
      throw new Error("Move must contain exactly one bit.");
    }

    if ((this.getLegalMoves(board.currentPlayerDiscs, board.nextPlayerDiscs) & move) === 0n) {
      throw new Error("Illegal move.");
    }

    let flippedPieces = 0n;

    const directions = [
      [1, this.AvoidFileA],
      [-1, this.AvoidFileH],
      [8, this.MASK_64],
      [-8, this.MASK_64],
      [7, this.AvoidFileH],
      [9, this.AvoidFileA],
      [-7, this.AvoidFileA],
      [-9, this.AvoidFileH]
    ];

    for (const [shift, edgeMask] of directions) {
      let captured = 0n;
      let position = this.shift(move, shift) & edgeMask;

      while (position !== 0n && (position & board.nextPlayerDiscs) !== 0n) {
        captured |= position;
        position = this.shift(position, shift) & edgeMask;
      }

      // Only flip pieces if the line ends with our own piece.
      if ((position & board.currentPlayerDiscs) !== 0n) {
        flippedPieces |= captured;
      }
    }

    if (board.blacksTurn) {
      board.blackDiscs |= move | flippedPieces;
      board.whiteDiscs &= ~flippedPieces & this.MASK_64;
    } else {
      board.blackDiscs &= ~flippedPieces & this.MASK_64;
      board.whiteDiscs |= move | flippedPieces;
    }
    board.blacksTurn = !board.blacksTurn;
  },

  pass(board) {
    board.blacksTurn = !board.blacksTurn;
  },

  generateDirectionalMoves(player, opponent, empty, shift, edgeMask) {
    let targets = this.shift(player, shift) & opponent & edgeMask;

    // Expand through contiguous opponent pieces (6 times).
    for (let i = 0; i < 6; i++) {
      targets |= this.shift(targets, shift) & opponent & edgeMask;
    }

    // TODO: Is empty really needed here?
    return this.shift(targets, shift) & empty & edgeMask;
  },

  getStableDiscs(board) {
    // Maybe only start checking when a corner's been placed? No need to re-check all the stable discs... Maybe store as part of board state, update only after move based on discs in-sight of those changed, ignoring already-stable ones?
    return (
      this.getStableDiscsBySurrounded(board) |
      this.getStableDiscsByCornerConnected(board)
    );
  },

  getStableDiscsBySurrounded(board) {
    const empty = ~(board.blackDiscs | board.whiteDiscs) & this.MASK_64;

    const directions = [
      [1, this.AvoidFileA],
      [-1, this.AvoidFileH],
      [8, this.MASK_64],
      [-8, this.MASK_64],
      [7, this.AvoidFileH],
      [9, this.AvoidFileA],
      [-7, this.AvoidFileA],
      [-9, this.AvoidFileH]
    ];

    let inSight = 0n;

    for (const [shift, edgeMask] of directions) {
      let ray = empty;

      for (let i = 0; i < 7; i++) {
        ray = this.shift(ray, shift) & edgeMask;
        inSight |= ray;
      }
    }

    return ~inSight & this.MASK_64;
  },

  getStableDiscsByCornerConnected(board) {
    const TOP_ROW = 0x00000000000000FFn;
    const BOTTOM_ROW = 0xFF00000000000000n;
    const LEFT_COLUMN = 0x0101010101010101n;
    const RIGHT_COLUMN = 0x8080808080808080n;

    const corners = [
      [1n, 8, 1, this.AvoidFileA, TOP_ROW, LEFT_COLUMN],
      [1n << 7n, 8, -1, this.AvoidFileH, TOP_ROW, RIGHT_COLUMN],
      [1n << 56n, -8, 1, this.AvoidFileA, BOTTOM_ROW, LEFT_COLUMN],
      [1n << 63n, -8, -1, this.AvoidFileH, BOTTOM_ROW, RIGHT_COLUMN],
    ];

    let stable = 0n;

    for (const discs of [board.blackDiscs, board.whiteDiscs]) {
      for (const [corner, verticalShift, horizontalShift, edgeMask, verticalInclusion, horizontalInclusion] of corners) {
        let connected = discs & corner;
        if (connected !== 0n) {
          let overlap;
          let changed;

          do {
            const vertical = this.shift(connected, verticalShift) | verticalInclusion;
            const horizontal = (this.shift(connected, horizontalShift) & edgeMask) | horizontalInclusion;

            overlap = (vertical & horizontal & discs) | connected;

            changed = overlap !== connected;
            connected = overlap;
          } while (changed);

          stable |= connected;
        }
      }
    }

    return stable;
  },

  shift(bitboard, shift) {
    return shift > 0
      ? (bitboard << BigInt(shift)) & this.MASK_64
      : bitboard >> BigInt(-shift);
  },
};
