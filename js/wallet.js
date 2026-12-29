"use strict";

/**
 * WALLET.JS
 * Tanggung jawab modul ini HANYA:
 *   - Memegang & menampilkan saldo wallet (rekening bersama semua kedai)
 *   - Menambah saldo (income dari kedai yang sedang aktif)
 *   - Mengurangi saldo (pembelian upgrade, dan nanti: isi bahan baku,
 *     buka kedai baru di tahap-tahap berikutnya)
 *   - Menyimpan & memuat saldo lewat Storage.js
 *
 * PENTING: Wallet TIDAK terikat ke satu kedai. Semua kedai menyetor
 * pendapatannya ke sini, dan semua pengeluaran diambil dari sini juga --
 * bukan dari state masing-masing kedai. Modul ini tidak tahu apa-apa
 * soal upgrade, kedai, atau game loop.
 */

const Wallet = {
  balance: 0,
  displayedHeroBalance: 0,
  heroAnimFrame: null,
  dom: {},

  init() {
    this.cacheDom();
    this.balance = Storage.getWalletBalance();
    this.displayedHeroBalance = this.balance;
    this.render();
  },

  /**
   * Saldo ditampilkan di beberapa tempat sekaligus supaya selalu
   * terlihat: hero card Dashboard, widget kecil di sidebar (terlihat
   * di tab apa pun), dan banner di screen "Kedai Saya".
   */
  cacheDom() {
    this.dom = {
      hero: document.getElementById("wallet-balance-hero"),
      heroDelta: document.getElementById("wallet-delta-hero"),
      heroTicker: document.getElementById("wallet-ticker-bar"),
      sidebar: document.getElementById("wallet-balance-sidebar"),
      selector: document.getElementById("wallet-balance-selector"),
    };
  },

  /** Menampilkan saldo terbaru ke semua elemen yang merujuk ke wallet. */
  render() {
    const formatted = Utils.formatMoney(this.balance);
    if (this.dom.sidebar) this.dom.sidebar.textContent = formatted;
    if (this.dom.selector) this.dom.selector.textContent = formatted;
    this.animateHeroTo(this.balance);
  },

  /** Animasi Smooth Count-Up (ease-out) untuk angka saldo hero Dashboard. */
  animateHeroTo(target) {
    const el = this.dom.hero;
    if (!el) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      this.displayedHeroBalance = target;
      el.textContent = Utils.formatMoney(target);
      return;
    }

    if (this.heroAnimFrame) {
      cancelAnimationFrame(this.heroAnimFrame);
      this.heroAnimFrame = null;
    }

    const start = this.displayedHeroBalance;
    const diff = target - start;
    if (Math.abs(diff) < 0.01) {
      this.displayedHeroBalance = target;
      el.textContent = Utils.formatMoney(target);
      return;
    }

    const duration = 420;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      this.displayedHeroBalance = start + diff * eased;
      el.textContent = Utils.formatMoney(this.displayedHeroBalance);

      if (t < 1) {
        this.heroAnimFrame = requestAnimationFrame(step);
      } else {
        this.displayedHeroBalance = target;
        el.textContent = Utils.formatMoney(target);
        this.heroAnimFrame = null;
      }
    };

    this.heroAnimFrame = requestAnimationFrame(step);
  },

  /** Menampilkan indikator +Rp... melayang tipis & mengulang progress ticker 1 detik. */
  showIncomeFeedback(amount) {
    if (amount <= 0) return;

    const deltaEl = this.dom.heroDelta;
    if (deltaEl) {
      deltaEl.textContent = "+" + Utils.formatMoney(amount);
      deltaEl.classList.remove("dashboard-hero__delta--show");
      void deltaEl.offsetWidth;
      deltaEl.classList.add("dashboard-hero__delta--show");
    }

    const tickerEl = this.dom.heroTicker;
    if (tickerEl) {
      tickerEl.classList.remove("dashboard-hero__ticker-bar--run");
      void tickerEl.offsetWidth;
      tickerEl.classList.add("dashboard-hero__ticker-bar--run");
    }
  },

  /** Memicu animasi "pulse" pada tampilan saldo di hero Dashboard. */
  pulse() {
    UI.pulseElement(this.dom.hero);
  },

  /** @param {number} amount @returns {boolean} true jika saldo mencukupi. */
  canAfford(amount) {
    return this.balance >= amount;
  },

  /**
   * Menambah saldo (mis. income idle/offline dari kedai aktif).
   * TIDAK langsung disimpan ke localStorage tiap kali dipanggil
   * (dipanggil setiap detik oleh game.js), supaya tidak membebani
   * penyimpanan. Penyimpanan permanen terjadi lewat autosave berkala
   * atau saat sesi berakhir (lihat Game.saveNow() & Game.endSession()).
   * @param {number} amount
   */
  add(amount) {
    this.balance += amount;
    this.render();
    this.showIncomeFeedback(amount);
  },

  /**
   * Mengurangi saldo untuk sebuah pembelian. Langsung disimpan ke
   * localStorage karena ini aksi eksplisit pemain (sama seperti aturan
   * lama: pembelian upgrade langsung memicu auto save).
   * @param {number} amount
   * @returns {boolean} true jika berhasil (saldo cukup)
   */
  spend(amount) {
    if (!this.canAfford(amount)) return false;

    this.balance -= amount;
    this.render();
    this.persist();
    return true;
  },

  /** Menyimpan saldo saat ini ke localStorage lewat Storage.js. */
  persist() {
    Storage.saveWalletBalance(this.balance);
  },
};

document.addEventListener("DOMContentLoaded", () => {
  Wallet.init();
});
