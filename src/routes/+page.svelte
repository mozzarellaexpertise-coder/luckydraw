<script>
  import { onMount, tick, onDestroy } from 'svelte';

  let numbers = Array.from({ length: 100 }, (_, i) => i);
  let rows = [];
  for (let i = 0; i < 100; i += 10) rows.push(numbers.slice(i, i + 10));

  let balance = 100000;
  let bets = [];
  let randomNum = 0;
  let drawNum = -1;
  let hitSet = new Set();
  let remaining = '00:00';
  let bettingOpen = true;
  let bettingPaused = false;
  let nextDrawTime;
  let message = '';
  let message1 = '';
  let postDrawRemaining = '00:30';

  const BET_AMOUNT = 1000;
  const BET_COLOR = '#2ecc71';

  function twoDigits(n){ return (n ?? 0).toString().padStart(2,'0'); }

  $: slotStates = numbers.map(num => {
    const bet = bets.find(b => b.num === num);
    return {
      num,
      hasBet: !!bet,
      color: bet ? bet.color : '#222',
      isWinner: drawNum === num && bettingPaused
    }
  });

  onMount(() => {
    // Restore balance safely
    if (typeof localStorage !== 'undefined') {
      balance = parseInt(localStorage.getItem('balance')) || 100000;
    }

    scheduleNextDraw();
    updateCountdown();

    const countdownTimer = setInterval(updateCountdown, 1000);

    // Random number flash
    let flashTimeout;
    function flashRandom() {
      if (!bettingPaused) randomNum = Math.floor(Math.random() * 100);
      const nextDelay = Math.floor(Math.random() * 5 + 1) * 1000;
      flashTimeout = setTimeout(flashRandom, nextDelay);
    }
    flashRandom();

    onDestroy(() => {
      clearInterval(countdownTimer);
      clearTimeout(flashTimeout);
    });
  });

  function scheduleNextDraw() {
    const now = new Date();
    nextDrawTime = new Date(now.getTime() + 3*60*1000);
  }

  function updateCountdown(){
    const now = new Date();
    const diffMs = nextDrawTime - now;
    const diffSec = Math.max(0, Math.floor(diffMs/1000));
    const mins = Math.floor(diffSec/60);
    const secs = diffSec % 60;
    remaining = `${twoDigits(mins)}:${twoDigits(secs)}`;
    bettingOpen = diffSec > 30 && !bettingPaused;

    if(diffSec <= 0 && !bettingPaused) triggerDraw();
  }

  function onNumberClick(num){
    if(!bettingOpen) return;

    const existing = bets.findIndex(b => b.num === num);
    if(existing !== -1){
      balance += BET_AMOUNT;
      bets.splice(existing, 1);
      bets = [...bets];
    } else if(balance >= BET_AMOUNT){
      balance -= BET_AMOUNT;
      bets = [...bets, { num, color: BET_COLOR }];
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('balance', balance);
    }
  }

  async function triggerDraw(){
    bettingPaused = true;
    drawNum = Math.floor(Math.random() * 100);
    randomNum = drawNum;

    let payout = 0;
    for(const b of bets){
      if(b.num === drawNum){
        payout += BET_AMOUNT*80;
        hitSet.add(b.num);
      }
    }

    if(payout > 0){
      balance += payout;
      message1 = `🎉 You won ${payout.toLocaleString()} Ks!`;
    } else {
      message1 = '😢 No Win this time!';
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('balance', balance);
    }

    await tick();

    // 30 sec post-draw pause
    let pauseSec = 30;
    postDrawRemaining = `00:${twoDigits(pauseSec)}`;
    message = `Next round in ${postDrawRemaining}`;

    const pauseInterval = setInterval(()=>{
      pauseSec--;
      postDrawRemaining = `00:${twoDigits(pauseSec)}`;
      message = `Next round in ${postDrawRemaining}`;

      if(pauseSec <= 0){
        clearInterval(pauseInterval);
        hitSet.clear();
        bettingPaused = false;
        drawNum = -1;
        message = '';
        message1 = '';
        // Reset bankroll if broke
        if(balance <= 0) balance = 100000;
        scheduleNextDraw();
      }
    }, 1000);
  }
</script>

<main>
  <h2>Lucky Draw — Balance: {balance?.toLocaleString()}</h2>

  <div>
    {#if bettingPaused}
      {message}
    {:else}
      Next draw in: <strong>{remaining}</strong> — {bettingOpen ? 'Betting Open' : '🔒 Betting Closed'}
    {/if}
  </div>

  <div class="status-message">
    {#if message1}
      <span>{message1}</span>
    {/if}
  </div>

  <div class="flash-number">{twoDigits(randomNum)}</div>

  {#each Array.from({length:10}) as _, r}
    <div class="row">
      {#each slotStates.slice(r*10, r*10+10) as slot}
        <button
          class="cell"
          style="background:{slot.isWinner ? '#e74c3c' : slot.color};
                 box-shadow:{slot.isWinner ? '0 0 15px #e74c3c, 0 0 30px #e74c3c' : 'none'};"
          on:click={() => onNumberClick(slot.num)}
          on:touchstart={() => onNumberClick(slot.num)}
          disabled={!bettingOpen}
        >
          {twoDigits(slot.num)}
        </button>
      {/each}
    </div>
  {/each}
</main>

<style>
  /* 🦏 Global layout */
  main {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    font-family: monospace;
    padding: calc(1rem + env(safe-area-inset-top)) 1rem 1rem 1rem;
    background: #000;
    color: #ddd;
    min-height: 100vh;
    box-sizing: border-box;
  }

  h2 {
    font-size: clamp(16px, 4vw, 22px);
    text-align: center;
    word-wrap: break-word;
    margin-bottom: 0.5rem;
  }

  .flash-number {
    font-size: clamp(28px, 6vw, 48px);
    font-weight: bold;
    color: #fffa00;
    text-shadow: 0 0 10px #fffa00, 0 0 20px #fffa00;
    margin: 0.8rem 0;
    min-height: 10vw; /* prevents layout jump when number changes */
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
    margin: 4px 0;
  }

  /* 🧩 Responsive button cells */
  .cell {
    width: 8vw;
    height: 8vw;
    min-width: 32px;
    min-height: 32px;
    color: #fff;
    border-radius: 4px;
    border: none;
    cursor: pointer;
    font-family: monospace;
    font-size: clamp(12px, 3vw, 18px);
    transition: transform 0.15s, box-shadow 0.15s;
  }

  .cell:hover {
    transform: scale(1.1);
  }

  .cell:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .status-message {
    margin-top: 12px;
    font-size: clamp(14px, 2.5vw, 18px);
    min-height: 24px;
    text-align: center;
  }

  /* 🧭 Text scaling & viewport fixes for Android */
  html, body {
    -webkit-text-size-adjust: none;
    font-size: 16px;
    margin: 0;
    padding: 0;
  }
</style>