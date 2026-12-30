//+------------------------------------------------------------------+
//|                                               AMB_Pro_XAUUSD.mq5 |
//|   Standalone Native MT5 EA — Exact 1:1 Port of AMB (V2.5 Engine) |
//|   Runs directly on broker live candles & Bid/Ask (zero web lag). |
//+------------------------------------------------------------------+
#property copyright "AMB Pro Native MT5"
#property version   "2.50"
#property strict

#include <Trade\Trade.mqh>

//--- Enums (matching AMB Engine 1:1)
enum ENUM_AMB_SIG_MODE
{
   AMB_SIG_EASY   = 0, // EASY   (Press 55%, Body 45%, Vol 1.2x)
   AMB_SIG_NORMAL = 1, // NORMAL (Press 65%, Body 55%, Vol 1.5x) [DEFAULT]
   AMB_SIG_STRICT = 2  // STRICT (Press 75%, Body 65%, Vol 2.0x)
};

enum ENUM_AMB_MA_TYPE
{
   AMB_MA_EMA = 0, // EMA
   AMB_MA_SMA = 1  // SMA
};

enum ENUM_AMB_MACD_MODE
{
   AMB_MACD_HIST  = 0, // Histogram [DEFAULT]
   AMB_MACD_CROSS = 1, // Line Cross
   AMB_MACD_ZERO  = 2  // Zero Line
};

enum ENUM_AMB_ENTRY_LOCK
{
   AMB_LOCK_RETEST_CANDLE = 0, // Retest Candle (Actual Entry + $3 SL) [SAFE]
   AMB_LOCK_SIGNAL_CANDLE = 1  // Signal Candle (Exact Default AMB)
};

enum ENUM_AMB_SL_METHOD
{
   AMB_SL_MANUAL = 0, // Manual Distance ($3.00) [DEFAULT]
   AMB_SL_ATR    = 1, // ATR
   AMB_SL_CANDLE = 2  // Signal Candle High/Low
};

enum ENUM_AMB_TP_METHOD
{
   AMB_TP_MANUAL = 0, // Manual Distance ($7.50) [DEFAULT]
   AMB_TP_RR     = 1  // RR Multiple
};

enum ENUM_AMB_SL_TRIGGER
{
   AMB_TRIG_WICK  = 0, // Wick (Hard Broker SL) [DEFAULT]
   AMB_TRIG_CLOSE = 1  // Candle Close
};

//--- Inputs: Execution & Broker Safety
input group "=== Execution & Safety ==="
input double              InpLotSize             = 0.01;          // Lot Size
input ulong               InpMagicNumber         = 20261224;      // Magic Number
input int                 InpMaxSpreadPts        = 60;            // Max Spread (points, 0=OFF)
input int                 InpSlippagePts         = 30;            // Max Slippage Deviation (points)
input bool                InpOneTradePerSym      = true;          // Only 1 Open AMB Trade per Symbol
input bool                InpFillRelativeSLTP    = true;          // Anchor SL/TP to Actual Fill Price (Never >$3 SL)
input double              InpMaxEntryGapUsd      = 0.0;           // Max Gap vs Calc Entry ($, 0=OFF)
input bool                InpUseHoldOrder        = true;          // Prepare & Hold Order if Price Runs Away
input int                 InpHoldMaxSeconds      = 300;           // Max Hold Window (sec, 120-300 = 2-5 min)
input double              InpHoldEntryTolUsd     = 0.35;          // Immediate Fill Tolerance vs Entry ($)
input double              InpHoldCancelTpPct     = 80.0;          // Cancel Hold if Price Reaches X% of TP
input bool                InpShowHud             = true;          // Show On-Chart Status Panel
input int                 InpCalcBars            = 5000;          // Historical Bars to Analyze (5000 M5 ~17 days)
input int                 InpHistDays            = 10;            // Backtest History Window (Days)
input double              InpDollarPer1          = 1.0;           // USD PnL per $1 Gold Move (0.01 lot = 1.0)

//--- Inputs: Session Time Filter (v2.1 — IST)
input group "=== Session Filter (IST) ==="
input bool                InpUseSession          = false;         // Enable Session Filter (false = 24H)
input int                 InpSessionStartHHMM    = 630;           // Session Start (HHMM IST, 630 = 06:30)
input int                 InpSessionEndHHMM      = 2200;          // Session End (HHMM IST, 2200 = 22:00)
input bool                InpAutoBrokerGmt       = true;          // Auto Detect Broker GMT Offset
input double              InpManualGmtOffsetHrs  = 2.0;           // Manual Broker GMT Offset (if Auto=false)

//--- Inputs: Volume Pressure Engine (v12)
input group "=== Volume Pressure Engine ==="
input bool                InpUseVPSignal         = true;          // Enable VP Signal Engine
input bool                InpEnableBuySell       = true;          // Enable Buy/Sell Signals
input ENUM_AMB_SIG_MODE   InpSigMode             = AMB_SIG_NORMAL;// Signal Mode
input bool                InpUseVolumeFilter     = true;          // Enable Volume Filter
input bool                InpUseMaxVol           = true;          // Enable Max Volume Cap
input bool                InpUseCustomVol        = true;          // Use Custom Min/Max Volume
input double              InpCustomMinVol        = 257.0;         // Custom Min Tick Volume
input double              InpCustomMaxVol        = 10000.0;       // Custom Max Tick Volume
input int                 InpVolLookback         = 20;            // Volume SMA Lookback
input double              InpMaxVolMult          = 2.5;           // Max Vol Multiplier (when Custom=false)
input bool                InpUseTrendFilter      = true;          // Trend Filter (EMA 200)
input ENUM_AMB_MA_TYPE    InpColorMaType         = AMB_MA_EMA;    // Trend MA Type
input int                 InpColorMaLen          = 200;           // Trend MA Length

//--- Inputs: MACD Filter (v2.3)
input group "=== MACD Filter ==="
input bool                InpUseMacdFilter       = true;          // Enable MACD Filter
input ENUM_AMB_MACD_MODE  InpMacdMode            = AMB_MACD_HIST; // MACD Mode
input int                 InpMacdFast            = 12;            // MACD Fast EMA
input int                 InpMacdSlow            = 26;            // MACD Slow EMA
input int                 InpMacdSig             = 9;             // MACD Signal EMA (TradingView Exact)
input bool                InpUseMacdRetest       = true;          // Recheck MACD on Retest Confirm

//--- Inputs: Retest, Zones, MTF & Entry Lock
input group "=== Retest & S/R Zones ==="
input bool                InpUseRetest           = true;          // Wait for Retest Before Entry
input int                 InpRetestMaxBars       = 22;            // Retest Max Wait Bars
input bool                InpUseZoneRetest       = true;          // Allow MAIN OB Zone Retest
input int                 InpSwingLength         = 8;             // Chart S/R OB Swing Length
input int                 InpBoxWidth            = 4;             // OB Box Width (ATR/10)
input double              InpRetestZoneMaxAtr    = 5.0;           // Max Zone/Level Distance (ATR50)
input bool                InpUseRetestReject     = true;          // Require Rejection Candle Close
input ENUM_AMB_ENTRY_LOCK InpEntryLockMode       = AMB_LOCK_RETEST_CANDLE; // Entry Lock Mode
input bool                InpUseStaleFilter      = true;          // Enable Stale Signal Filter
input double              InpStaleMaxPct         = 80.0;          // Max Progress to TP Before Cancel (%)

input group "=== MTF S/R Retest ==="
input bool                InpUseMtfRetest        = true;          // Allow MTF Pivot Retest
input ENUM_TIMEFRAMES     InpMtfTf1              = PERIOD_M1;     // MTF 1
input ENUM_TIMEFRAMES     InpMtfTf2              = PERIOD_M15;    // MTF 2
input ENUM_TIMEFRAMES     InpMtfTf3              = PERIOD_M30;    // MTF 3
input int                 InpMtfSwingLen         = 5;             // MTF Pivot Swing Length
input double              InpMtfTouchTolAtr      = 0.3;           // MTF Touch Tolerance (ATR50)

//--- Inputs: TP / SL & SL Buffer (Manual Gold Exact)
input group "=== TP / SL Settings ==="
input ENUM_AMB_SL_METHOD  InpSlMethod            = AMB_SL_MANUAL; // SL Method
input double              InpSlManualUsd         = 3.0;           // Manual SL Distance ($ price move)
input int                 InpSlAtrLen            = 14;            // SL ATR Length
input double              InpSlAtrMult           = 1.0;           // SL ATR Multiplier
input ENUM_AMB_TP_METHOD  InpTpMethod            = AMB_TP_MANUAL; // TP Method
input double              InpTpManualUsd         = 7.5;           // Manual TP Distance ($ price move)
input double              InpTpRr                = 2.0;           // TP RR Multiple (when TP=RR)
input ENUM_AMB_SL_TRIGGER InpSlTrigger           = AMB_TRIG_WICK; // SL Trigger Mode
input bool                InpUseSlBuffer         = true;          // Use SL Buffer (for Candle SL)
input int                 InpSlBufferLen         = 14;            // SL Buffer ATR Length
input double              InpSlBufferMult        = 0.2;           // SL Buffer ATR Multiplier

//--- Inputs: EMA 3/5 Exit, RSI Exit & Trailing Breakeven
input group "=== Exits & Trailing Breakeven ==="
input bool                InpUseEmaExit          = true;          // Enable EMA 3/5 Reversal Exit
input bool                InpUseRsiExit          = true;          // Enable RSI Extreme Exit
input int                 InpRsiLen              = 14;            // RSI Length
input double              InpRsiOB               = 81.0;          // RSI Overbought Exit
input double              InpRsiOS               = 18.0;          // RSI Oversold Exit
input int                 InpRevExitConfirm      = 3;             // EMA 3/5 Confirm Bars
input int                 InpRevExitMinBars      = 5;             // Min Bars Before Reversal Exit
input bool                InpUseBreakEven        = true;          // Enable Trailing Breakeven
input double              InpBeTriggerUsd        = 2.1;           // BE Trigger Profit ($ price move)
input double              InpBeTrailUsd          = 0.1;           // BE Trail Behind Best Price ($)

//--- Internal Structs
struct SrZone
{
   double top;
   double bottom;
   int    startIdx;
   bool   broken;
};

struct PendingSignal
{
   bool     active;
   int      dir;            // 1 = BUY, -1 = SELL
   datetime sigTime;        // Signal candle open time
   double   sigHigh;
   double   sigLow;
   double   pendingEntry;
   double   pendingSL;
   double   pendingTP;
   double   pendingVP;
   double   pendingBodyPct;
   bool     pendingVolOk;
   bool     pendingTrendOk;
};

//--- Prepared Hold Order (waits 2-5 min for price pullback to entry zone)
struct HoldOrder
{
   bool     active;
   int      dir;
   double   refEntry;
   double   slRaw;
   double   tpRaw;
   double   barLow;
   double   barHigh;
   double   slAtrVal;
   double   slBufVal;
   string   tag;
   datetime expireAt;
};

//--- Globals
CTrade        g_trade;
datetime      g_lastBarTime       = 0;
datetime      g_lastTrailModify   = 0;
PendingSignal g_pending;
HoldOrder     g_hold;

// Tracked open trade state (survives restart via position ticket match)
ulong         g_openTicket        = 0;
double        g_openBestPx        = 0.0;
bool          g_openBeDone        = false;
double        g_openEntryPx       = 0.0;
double        g_openInitSl        = 0.0;
double        g_openInitTp        = 0.0;
datetime      g_openBarTime       = 0;

// Latest telemetry for HUD
double        g_hudBuyPct         = 50.0;
double        g_hudSellPct        = 50.0;
double        g_hudBodyPct        = 0.0;
double        g_hudVolNow         = 0.0;
double        g_hudMacdHist       = 0.0;
double        g_hudRsi            = 50.0;
double        g_hudEma200         = 0.0;
bool          g_hudSessionOpen    = false;
bool          g_hudVolOk          = false;
bool          g_hudTrendOk        = false;
bool          g_hudMacdOk         = false;
string        g_hudStatus         = "WAITING NEW BAR";
int           g_hudWaitBars       = 0;

// Backtest Dashboard Stats (5000-bar / 10-day history)
int           g_btTrades          = 0;
int           g_btWins            = 0;
int           g_btLosses          = 0;
int           g_btBe              = 0;
int           g_btTp              = 0;
int           g_btSl              = 0;
int           g_btEmaW            = 0;
int           g_btEmaL            = 0;
int           g_btRsiW            = 0;
int           g_btRsiL            = 0;
double        g_btWinRate         = 0.0;
double        g_btNetPnl          = 0.0;
double        g_btDayPnl          = 0.0;
double        g_btWeekPnl         = 0.0;
double        g_btMonthPnl        = 0.0;
double        g_btDaysSpan        = 0.0;
int           g_btBarsUsed        = 0;

const string  HUD_PREFIX          = "AMB_EA_HUD_";

//+------------------------------------------------------------------+
//| Helper: Normalize price to broker digits                         |
//+------------------------------------------------------------------+
double NormPx(double px)
{
   return NormalizeDouble(px, (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS));
}

//+------------------------------------------------------------------+
//| Helper: Minimum safe price floor                                 |
//+------------------------------------------------------------------+
double MinPriceFloor()
{
   double pt = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   return MathMax(pt, 0.00001);
}

//+------------------------------------------------------------------+
//| Helper: Normalize lot size to broker rules                       |
//+------------------------------------------------------------------+
double NormalizeLot(double lotReq)
{
   double minLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double stepLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(stepLot <= 0.0) stepLot = 0.01;
   double lot = MathMax(minLot, MathMin(maxLot, lotReq));
   lot = MathFloor(lot / stepLot + 1e-8) * stepLot;
   lot = MathMax(minLot, MathMin(maxLot, lot));
   int lotDigits = 2;
   if(stepLot >= 1.0) lotDigits = 0;
   else if(stepLot >= 0.1) lotDigits = 1;
   else if(stepLot >= 0.01) lotDigits = 2;
   else if(stepLot >= 0.001) lotDigits = 3;
   return NormalizeDouble(lot, lotDigits);
}

//+------------------------------------------------------------------+
//| Helper: Convert broker bar time to IST HHMM (Exact UTC+5:30)     |
//+------------------------------------------------------------------+
bool IsInIstSession(datetime brokerTime)
{
   if(!InpUseSession) return true;

   long brokerToUtcSec = 0;
   if(InpAutoBrokerGmt)
   {
      long diff = (long)(TimeCurrent() - TimeGMT());
      // Round to nearest 15 minutes (900 sec) to eliminate tick drift
      brokerToUtcSec = (long)MathRound((double)diff / 900.0) * 900;
   }
   else
   {
      brokerToUtcSec = (long)MathRound(InpManualGmtOffsetHrs * 3600.0);
   }

   // IST is always UTC + 5h30m (19800 seconds)
   datetime istTime = (datetime)((long)brokerTime - brokerToUtcSec + 19800);
   MqlDateTime dt;
   TimeToStruct(istTime, dt);
   int hhmm = dt.hour * 100 + dt.min;

   if(InpSessionStartHHMM <= InpSessionEndHHMM)
      return (hhmm >= InpSessionStartHHMM && hhmm <= InpSessionEndHHMM);
   return (hhmm >= InpSessionStartHHMM || hhmm <= InpSessionEndHHMM);
}

//+------------------------------------------------------------------+
//| Helper: Exact Pine/TS EMA series (oldest = 0, newest = n-1)      |
//+------------------------------------------------------------------+
void CalcEma(const double &src[], int period, double &out[])
{
   int n = ArraySize(src);
   ArrayResize(out, n);
   if(n == 0) return;
   int len = MathMax(1, period);
   double k = 2.0 / (len + 1.0);
   double ema = src[0];
   out[0] = ema;
   for(int i = 1; i < n; i++)
   {
      ema = (src[i] - ema) * k + ema;
      out[i] = ema;
   }
}

//+------------------------------------------------------------------+
//| Helper: Exact Pine/TS SMA series                                 |
//+------------------------------------------------------------------+
void CalcSma(const double &src[], int period, double &out[])
{
   int n = ArraySize(src);
   ArrayResize(out, n);
   int len = MathMax(1, period);
   double sum = 0.0;
   for(int i = 0; i < n; i++)
   {
      sum += src[i];
      if(i >= len) sum -= src[i - len];
      int denom = (i + 1 < len) ? (i + 1) : len;
      out[i] = sum / denom;
   }
}

//+------------------------------------------------------------------+
//| Helper: Exact Pine/TS Wilder RMA ATR                             |
//+------------------------------------------------------------------+
void CalcAtrRma(const MqlRates &rates[], int period, double floorVal, double &out[])
{
   int n = ArraySize(rates);
   ArrayResize(out, n);
   if(n == 0) return;
   int len = MathMax(1, period);
   double rma = MathMax(floorVal, rates[0].high - rates[0].low);
   out[0] = rma;
   for(int i = 1; i < n; i++)
   {
      double prevClose = rates[i - 1].close;
      double tr = rates[i].high - rates[i].low;
      double tr2 = MathAbs(rates[i].high - prevClose);
      double tr3 = MathAbs(rates[i].low - prevClose);
      if(tr2 > tr) tr = tr2;
      if(tr3 > tr) tr = tr3;
      if(tr < floorVal) tr = floorVal;
      rma = (rma * (len - 1) + tr) / len;
      out[i] = MathMax(floorVal, rma);
   }
}

//+------------------------------------------------------------------+
//| Helper: Exact Pine/TS Wilder RSI                                 |
//+------------------------------------------------------------------+
void CalcRsiWilder(const double &closes[], int period, double &out[])
{
   int n = ArraySize(closes);
   ArrayResize(out, n);
   if(n == 0) return;
   int len = MathMax(1, period);
   out[0] = 50.0;
   if(n == 1) return;

   double avgGain = 0.0;
   double avgLoss = 0.0;
   int seedLen = MathMin(len, n - 1);
   for(int i = 1; i <= seedLen; i++)
   {
      double diff = closes[i] - closes[i - 1];
      if(diff > 0) avgGain += diff;
      else avgLoss -= diff;
      out[i] = 50.0;
   }
   avgGain /= seedLen;
   avgLoss /= seedLen;
   if(avgLoss <= 1e-12) out[seedLen] = (avgGain > 0 ? 100.0 : 50.0);
   else out[seedLen] = 100.0 - 100.0 / (1.0 + avgGain / avgLoss);

   for(int i = seedLen + 1; i < n; i++)
   {
      double diff = closes[i] - closes[i - 1];
      double gain = (diff > 0 ? diff : 0.0);
      double loss = (diff < 0 ? -diff : 0.0);
      avgGain = (avgGain * (len - 1) + gain) / len;
      avgLoss = (avgLoss * (len - 1) + loss) / len;
      if(avgLoss <= 1e-12) out[i] = (avgGain > 0 ? 100.0 : 50.0);
      else out[i] = 100.0 - 100.0 / (1.0 + avgGain / avgLoss);
   }
}

//+------------------------------------------------------------------+
//| Helper: Signal Mode Effective Thresholds (exact Pine page 5)     |
//+------------------------------------------------------------------+
void GetModeThresholds(double &effPressure, double &effBody, double &effSpike)
{
   if(InpSigMode == AMB_SIG_EASY)
   {
      effPressure = 55.0;
      effBody     = 45.0;
      effSpike    = 1.2;
   }
   else if(InpSigMode == AMB_SIG_STRICT)
   {
      effPressure = 75.0;
      effBody     = 65.0;
      effSpike    = 2.0;
   }
   else // NORMAL
   {
      effPressure = 65.0;
      effBody     = 55.0;
      effSpike    = 1.5;
   }
}

//+------------------------------------------------------------------+
//| Helper: Latest confirmed MTF Pivot Support & Resistance          |
//+------------------------------------------------------------------+
void GetLatestMtfPivots(ENUM_TIMEFRAMES tf, int swingLen, datetime beforeTime,
                        bool &hasSup, double &supPx, bool &hasRes, double &resPx)
{
   hasSup = false; supPx = 0.0;
   hasRes = false; resPx = 0.0;

   int sLen = MathMax(2, swingLen);
   MqlRates mtfRates[];
   ArraySetAsSeries(mtfRates, false);
   int copied = CopyRates(_Symbol, tf, 0, 220, mtfRates);
   if(copied < sLen * 2 + 2) return;

   int tfSec = PeriodSeconds(tf);
   if(tfSec <= 0) tfSec = 60;

   // Walk forward so we end on the latest CONFIRMED pivot <= beforeTime
   for(int p = sLen; p < copied - sLen; p++)
   {
      int confirmIdx = p + sLen;
      datetime confirmCloseTime = mtfRates[confirmIdx].time + tfSec - 1;
      if(confirmCloseTime > beforeTime) break;

      bool isPH = true;
      bool isPL = true;
      double phVal = mtfRates[p].high;
      double plVal = mtfRates[p].low;

      for(int k = p - sLen; k <= p + sLen; k++)
      {
         if(k == p) continue;
         if(mtfRates[k].high >= phVal) isPH = false;
         if(mtfRates[k].low  <= plVal) isPL = false;
         if(!isPH && !isPL) break;
      }
      if(isPH) { hasRes = true; resPx = phVal; }
      if(isPL) { hasSup = true; supPx = plVal; }
   }
}

//+------------------------------------------------------------------+
//| Helper: Build active Chart MAIN OB Supply/Demand zones           |
//+------------------------------------------------------------------+
bool HasObOverlap(double newPoi, const SrZone &arr[], int count, double atrVal)
{
   double threshold = atrVal * 2.0;
   for(int i = 0; i < count; i++)
   {
      if(arr[i].broken) continue;
      double poi = (arr[i].top + arr[i].bottom) * 0.5;
      if(newPoi >= poi - threshold && newPoi <= poi + threshold)
         return false; // overlap found (matches ambiEngine.ts return value)
   }
   return true;
}

void BuildChartSrAndZones(const MqlRates &rates[], const double &atr50[], int evalIdx,
                          SrZone &demZones[], int &demCount,
                          SrZone &supZones[], int &supCount,
                          bool &hasChartSup, double &chartSupPx,
                          bool &hasChartRes, double &chartResPx)
{
   demCount = 0;
   supCount = 0;
   ArrayResize(demZones, 32);
   ArrayResize(supZones, 32);
   hasChartSup = false; chartSupPx = 0.0;
   hasChartRes = false; chartResPx = 0.0;

   int swingLen = MathMax(2, InpSwingLength);
   for(int i = swingLen * 2; i <= evalIdx; i++)
   {
      int pIdx = i - swingLen;
      bool isPH = true;
      bool isPL = true;
      double ph = rates[pIdx].high;
      double pl = rates[pIdx].low;

      for(int k = pIdx - swingLen; k <= pIdx + swingLen; k++)
      {
         if(k == pIdx) continue;
         if(rates[k].high >= ph) isPH = false;
         if(rates[k].low  <= pl) isPL = false;
         if(!isPH && !isPL) break;
      }

      double atrBuffer = atr50[i] * ((double)InpBoxWidth / 10.0);

      if(isPH)
      {
         hasChartRes = true; chartResPx = ph;
         double bTop = ph;
         double bBot = NormPx(ph - atrBuffer);
         double poi  = (bTop + bBot) * 0.5;
         if(HasObOverlap(poi, supZones, supCount, atr50[i]))
         {
            if(supCount < ArraySize(supZones))
            {
               supZones[supCount].top = bTop;
               supZones[supCount].bottom = bBot;
               supZones[supCount].startIdx = pIdx;
               supZones[supCount].broken = false;
               supCount++;
            }
            // Keep max 5 active zones
            int act = 0;
            for(int m = 0; m < supCount; m++) if(!supZones[m].broken) act++;
            if(act > 5)
            {
               for(int m = 0; m < supCount; m++)
                  if(!supZones[m].broken) { supZones[m].broken = true; break; }
            }
         }
      }
      else if(isPL)
      {
         hasChartSup = true; chartSupPx = pl;
         double bBot = pl;
         double bTop = NormPx(pl + atrBuffer);
         double poi  = (bTop + bBot) * 0.5;
         if(HasObOverlap(poi, demZones, demCount, atr50[i]))
         {
            if(demCount < ArraySize(demZones))
            {
               demZones[demCount].top = bTop;
               demZones[demCount].bottom = bBot;
               demZones[demCount].startIdx = pIdx;
               demZones[demCount].broken = false;
               demCount++;
            }
            int act = 0;
            for(int m = 0; m < demCount; m++) if(!demZones[m].broken) act++;
            if(act > 5)
            {
               for(int m = 0; m < demCount; m++)
                  if(!demZones[m].broken) { demZones[m].broken = true; break; }
            }
         }
      }

      // BOS invalidation
      for(int m = 0; m < supCount; m++)
         if(!supZones[m].broken && supZones[m].startIdx + swingLen < i && rates[i].close >= supZones[m].top)
            supZones[m].broken = true;
      for(int m = 0; m < demCount; m++)
         if(!demZones[m].broken && demZones[m].startIdx + swingLen < i && rates[i].close <= demZones[m].bottom)
            demZones[m].broken = true;
   }
}

//+------------------------------------------------------------------+
//| Helper: Zone / Level retest touch checks                         |
//+------------------------------------------------------------------+
bool TouchZoneBuy(const SrZone &demZones[], int demCount, double barLo, double barHi, double entryLvl, double maxDist)
{
   for(int m = 0; m < demCount; m++)
   {
      if(demZones[m].broken) continue;
      if(demZones[m].top <= entryLvl && (entryLvl - demZones[m].top) <= maxDist &&
         barLo <= demZones[m].top && barHi >= demZones[m].bottom)
         return true;
   }
   return false;
}

bool TouchZoneSell(const SrZone &supZones[], int supCount, double barLo, double barHi, double entryLvl, double maxDist)
{
   for(int m = 0; m < supCount; m++)
   {
      if(supZones[m].broken) continue;
      if(supZones[m].bottom >= entryLvl && (supZones[m].bottom - entryLvl) <= maxDist &&
         barHi >= supZones[m].bottom && barLo <= supZones[m].top)
         return true;
   }
   return false;
}

bool TouchLevelBuy(double barLo, double barHi, bool hasLvl, double lvl, double tol, double entryLvl, double maxDist)
{
   if(!hasLvl) return false;
   return (lvl <= entryLvl && (entryLvl - lvl) <= maxDist &&
           barLo <= lvl + tol && barHi >= lvl - tol);
}

bool TouchLevelSell(double barLo, double barHi, bool hasLvl, double lvl, double tol, double entryLvl, double maxDist)
{
   if(!hasLvl) return false;
   return (lvl >= entryLvl && (lvl - entryLvl) <= maxDist &&
           barHi >= lvl - tol && barLo <= lvl + tol);
}

//+------------------------------------------------------------------+
//| Helper: Calculate SL & TP levels (exact AMB f_calcLevels)        |
//+------------------------------------------------------------------+
void CalcLevels(double refPrice, double barLow, double barHigh, int dir,
                double slAtrVal, double slBufVal, double &outSl, double &outTp)
{
   double buf = InpUseSlBuffer ? slBufVal : 0.0;
   double sl = 0.0;
   if(InpSlMethod == AMB_SL_MANUAL)
      sl = (dir == 1) ? (refPrice - InpSlManualUsd) : (refPrice + InpSlManualUsd);
   else if(InpSlMethod == AMB_SL_ATR)
      sl = (dir == 1) ? (refPrice - slAtrVal) : (refPrice + slAtrVal);
   else
      sl = (dir == 1) ? (barLow - buf) : (barHigh + buf);

   double risk = MathMax(MinPriceFloor(), MathAbs(refPrice - sl));
   double tpDist = (InpTpMethod == AMB_TP_RR) ? (risk * InpTpRr) : InpTpManualUsd;
   double tp = (dir == 1) ? (refPrice + tpDist) : (refPrice - tpDist);

   outSl = NormPx(sl);
   outTp = NormPx(tp);
}

//+------------------------------------------------------------------+
//| Helper: Find currently open position belonging to this EA        |
//+------------------------------------------------------------------+
ulong FindOpenPosition(int &outDir, double &outEntry, double &outSl, double &outTp, datetime &outOpenTime)
{
   outDir = 0; outEntry = 0.0; outSl = 0.0; outTp = 0.0; outOpenTime = 0;
   int total = PositionsTotal();
   for(int i = total - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if((ulong)PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      long pType = PositionGetInteger(POSITION_TYPE);
      outDir = (pType == POSITION_TYPE_BUY) ? 1 : -1;
      outEntry = PositionGetDouble(POSITION_PRICE_OPEN);
      outSl = PositionGetDouble(POSITION_SL);
      outTp = PositionGetDouble(POSITION_TP);
      outOpenTime = (datetime)PositionGetInteger(POSITION_TIME);
      return ticket;
   }
   return 0;
}

//+------------------------------------------------------------------+
//| Place native MT5 BUY or SELL right at live broker Bid/Ask        |
//+------------------------------------------------------------------+
bool PlaceMarketOrder(int dir, double refEntry, double slRaw, double tpRaw,
                      double barLow, double barHigh, double slAtrVal, double slBufVal, string tag)
{
   int spreadPts = (int)SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);
   if(InpMaxSpreadPts > 0 && spreadPts > InpMaxSpreadPts)
   {
      g_hudStatus = "SKIP: SPREAD " + IntegerToString(spreadPts) + " > " + IntegerToString(InpMaxSpreadPts);
      Print("AMB SKIP: ", g_hudStatus);
      return false;
   }

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double livePx = (dir == 1) ? ask : bid;

   // Optional Max Entry Gap guard vs calculated entry
   if(InpMaxEntryGapUsd > 0.0 && MathAbs(livePx - refEntry) > InpMaxEntryGapUsd)
   {
      g_hudStatus = "SKIP: GAP $" + DoubleToString(MathAbs(livePx - refEntry), 2);
      Print("AMB SKIP: Live price ", livePx, " vs calc entry ", refEntry, " gap too large.");
      return false;
   }

   double sl = slRaw;
   double tp = tpRaw;
   if(InpFillRelativeSLTP)
   {
      // Anchor SL/TP directly to live MT5 Bid/Ask so SL risk is ALWAYS exact!
      CalcLevels(livePx, barLow, barHigh, dir, slAtrVal, slBufVal, sl, tp);
   }

   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   long stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minDist = MathMax((double)stopsLvl * point, point * 10);

   double orderSl = (InpSlTrigger == AMB_TRIG_WICK) ? sl : 0.0;
   double orderTp = tp;

   if(dir == 1)
   {
      if((orderSl > 0 && livePx <= orderSl + minDist) || livePx >= orderTp - minDist)
      {
         g_hudStatus = "SKIP: SL/TP TOO CLOSE";
         return false;
      }
   }
   else
   {
      if((orderSl > 0 && livePx >= orderSl - minDist) || livePx <= orderTp + minDist)
      {
         g_hudStatus = "SKIP: SL/TP TOO CLOSE";
         return false;
      }
   }

   double lot = NormalizeLot(InpLotSize);
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePts);
   g_trade.SetTypeFillingBySymbol(_Symbol);

   string comment = "AMB " + tag;
   bool ok = (dir == 1)
             ? g_trade.Buy(lot, _Symbol, ask, orderSl, orderTp, comment)
             : g_trade.Sell(lot, _Symbol, bid, orderSl, orderTp, comment);

   if(ok)
   {
      int d; double e, s, t; datetime ot;
      ulong ticket = FindOpenPosition(d, e, s, t, ot);
      g_openTicket  = ticket;
      g_openEntryPx = (e > 0 ? e : livePx);
      g_openBestPx  = g_openEntryPx;
      g_openBeDone  = false;
      g_openInitSl  = sl;
      g_openInitTp  = tp;
      g_openBarTime = iTime(_Symbol, PERIOD_CURRENT, 0);
      g_hudStatus   = (dir == 1 ? "OPEN BUY @ " : "OPEN SELL @ ") + DoubleToString(g_openEntryPx, (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS));
      Print("AMB TRADED ", (dir == 1 ? "BUY" : "SELL"), " lot=", lot,
            " fill=", g_openEntryPx, " SL=", orderSl, " TP=", orderTp, " tag=", tag);
      return true;
   }

   g_hudStatus = "ERR: " + g_trade.ResultRetcodeDescription();
   Print("AMB ORDER FAILED: ", g_trade.ResultRetcodeDescription());
   return false;
}

//+------------------------------------------------------------------+
//| Execute or Hold (2-5 min) if live price moved off target entry   |
//+------------------------------------------------------------------+
bool ExecuteTrade(int dir, double refEntry, double slRaw, double tpRaw,
                  double barLow, double barHigh, double slAtrVal, double slBufVal, string tag)
{
   if(InpUseHoldOrder && refEntry > 0.0)
   {
      double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      bool priceAway = (dir == 1)
                       ? (ask > refEntry + InpHoldEntryTolUsd)
                       : (bid < refEntry - InpHoldEntryTolUsd);
      if(priceAway)
      {
         int holdSec = MathMax(60, MathMin(600, InpHoldMaxSeconds));
         g_hold.active   = true;
         g_hold.dir      = dir;
         g_hold.refEntry = refEntry;
         g_hold.slRaw    = slRaw;
         g_hold.tpRaw    = tpRaw;
         g_hold.barLow   = barLow;
         g_hold.barHigh  = barHigh;
         g_hold.slAtrVal = slAtrVal;
         g_hold.slBufVal = slBufVal;
         g_hold.tag      = tag;
         g_hold.expireAt = TimeCurrent() + holdSec;
         int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
         g_hudStatus = (dir == 1 ? "HOLD BUY @ " : "HOLD SELL @ ") + DoubleToString(refEntry, digits);
         Print("AMB HOLD ARMED ", (dir == 1 ? "BUY" : "SELL"), " target=", DoubleToString(refEntry, digits),
               " live=", DoubleToString((dir == 1 ? ask : bid), digits), " wait=", holdSec, "s");
         return true;
      }
   }
   return PlaceMarketOrder(dir, refEntry, slRaw, tpRaw, barLow, barHigh, slAtrVal, slBufVal, tag);
}

//+------------------------------------------------------------------+
//| Real-time tick check for prepared Hold Order (2-5 min window)    |
//+------------------------------------------------------------------+
void CheckHoldOrder()
{
   if(!g_hold.active) return;

   int d; double e, s, t; datetime ot;
   if(InpOneTradePerSym && FindOpenPosition(d, e, s, t, ot) != 0)
   {
      g_hold.active = false;
      return;
   }

   datetime now = TimeCurrent();
   if(now >= g_hold.expireAt)
   {
      g_hold.active = false;
      g_hudStatus = "HOLD EXPIRED";
      Print("AMB HOLD EXPIRED target=", g_hold.refEntry);
      return;
   }

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0 || bid <= 0) return;

   double livePx = (g_hold.dir == 1) ? ask : bid;
   double tpDist = MathAbs(g_hold.tpRaw - g_hold.refEntry);
   if(InpHoldCancelTpPct > 0.0 && tpDist > 0.0)
   {
      double prog = (g_hold.dir == 1)
                    ? (livePx - g_hold.refEntry) / tpDist
                    : (g_hold.refEntry - livePx) / tpDist;
      if(prog * 100.0 >= InpHoldCancelTpPct)
      {
         g_hold.active = false;
         g_hudStatus = "HOLD CANCEL: TP RUN";
         Print("AMB HOLD CANCELLED (TP RUN) live=", livePx);
         return;
      }
   }

   bool inZone = (g_hold.dir == 1)
                 ? (ask <= g_hold.refEntry + InpHoldEntryTolUsd && ask > g_hold.slRaw)
                 : (bid >= g_hold.refEntry - InpHoldEntryTolUsd && bid < g_hold.slRaw);
   if(inZone)
   {
      Print("AMB HOLD TRIGGERED ", (g_hold.dir == 1 ? "BUY" : "SELL"), " @ ", livePx,
            " (target ", g_hold.refEntry, ")");
      PlaceMarketOrder(g_hold.dir, g_hold.refEntry, g_hold.slRaw, g_hold.tpRaw,
                       g_hold.barLow, g_hold.barHigh, g_hold.slAtrVal, g_hold.slBufVal, g_hold.tag + "-HOLD");
      g_hold.active = false;
   }
   else
   {
      int leftSec = (int)(g_hold.expireAt - now);
      int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
      g_hudStatus = (g_hold.dir == 1 ? "HOLD BUY " : "HOLD SELL ") +
                    DoubleToString(g_hold.refEntry, digits) + " (" + IntegerToString(leftSec) + "s)";
   }
}

//+------------------------------------------------------------------+
//| Real-time Trailing Breakeven + Close-Mode SL management          |
//+------------------------------------------------------------------+
void ManageOpenPositionTick()
{
   int dir; double entry, curSl, curTp; datetime openTime;
   ulong ticket = FindOpenPosition(dir, entry, curSl, curTp, openTime);
   if(ticket == 0)
   {
      g_openTicket = 0;
      g_openBeDone = false;
      return;
   }

   if(g_openTicket != ticket)
   {
      g_openTicket  = ticket;
      g_openEntryPx = entry;
      g_openBestPx  = entry;
      g_openBeDone  = (dir == 1 ? (curSl >= entry - 1e-6) : (curSl > 0 && curSl <= entry + 1e-6));
      g_openInitSl  = curSl;
      g_openInitTp  = curTp;
      g_openBarTime = openTime;
   }

   if(!InpUseBreakEven) return;

   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double curPx = (dir == 1) ? bid : ask;

   if(dir == 1 && curPx > g_openBestPx) g_openBestPx = curPx;
   if(dir == -1 && (g_openBestPx <= 0 || curPx < g_openBestPx)) g_openBestPx = curPx;

   double beProfit = (dir == 1) ? (g_openBestPx - g_openEntryPx) : (g_openEntryPx - g_openBestPx);
   if(beProfit < InpBeTriggerUsd) return;

   double trailSL = (dir == 1) ? (g_openBestPx - InpBeTrailUsd) : (g_openBestPx + InpBeTrailUsd);
   double newSL   = (dir == 1) ? MathMax(trailSL, g_openEntryPx) : MathMin(trailSL, g_openEntryPx);
   newSL = NormPx(newSL);

   bool improves = (dir == 1) ? (curSl <= 0 || newSL > curSl + 0.05) : (curSl <= 0 || newSL < curSl - 0.05);
   if(!improves) return;

   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   long stopsLvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minDist = MathMax((double)stopsLvl * point, point * 5);
   if(dir == 1 && newSL >= bid - minDist) return;
   if(dir == -1 && newSL <= ask + minDist) return;

   // Throttle SL modify to max once per second
   if(TimeCurrent() - g_lastTrailModify < 1) return;
   g_lastTrailModify = TimeCurrent();

   if(g_trade.PositionModify(ticket, newSL, curTp))
   {
      g_openBeDone = true;
      g_hudStatus = "BE TRAIL SL -> " + DoubleToString(newSL, (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS));
      Print("AMB BE TRAIL ticket=", ticket, " newSL=", newSL, " best=", g_openBestPx);
   }
}

//+------------------------------------------------------------------+
//| Main Engine Evaluation on New Confirmed Closed Bar               |
//+------------------------------------------------------------------+
void EvaluateClosedBar()
{
   int barsNeeded = MathMax(300, InpCalcBars);
   MqlRates rates[];
   ArraySetAsSeries(rates, false); // oldest = 0, forming = n-1, confirmed closed = n-2
   int n = CopyRates(_Symbol, PERIOD_CURRENT, 0, barsNeeded, rates);
   if(n < 240)
   {
      g_hudStatus = "LOADING BARS (" + IntegerToString(n) + ")";
      return;
   }

   int evalIdx = n - 2; // Last CONFIRMED closed candle

   // Build indicator arrays
   double closes[], volumes[];
   ArrayResize(closes, n);
   ArrayResize(volumes, n);
   for(int i = 0; i < n; i++)
   {
      closes[i]  = rates[i].close;
      volumes[i] = (double)rates[i].tick_volume;
   }

   double ema200[], macdFastArr[], macdSlowArr[], macdLine[], macdSig[], macdHist[];
   double ema3[], ema5[], rsiArr[], volSma[];
   double atr50[], slAtrArr[], slBufArr[];

   if(InpColorMaType == AMB_MA_SMA) CalcSma(closes, InpColorMaLen, ema200);
   else                             CalcEma(closes, InpColorMaLen, ema200);

   CalcEma(closes, MathMax(1, InpMacdFast), macdFastArr);
   CalcEma(closes, MathMax(2, InpMacdSlow), macdSlowArr);
   ArrayResize(macdLine, n);
   for(int i = 0; i < n; i++) macdLine[i] = macdFastArr[i] - macdSlowArr[i];
   CalcEma(macdLine, MathMax(1, InpMacdSig), macdSig);
   ArrayResize(macdHist, n);
   for(int i = 0; i < n; i++) macdHist[i] = macdLine[i] - macdSig[i];

   CalcEma(closes, 3, ema3);
   CalcEma(closes, 5, ema5);
   CalcRsiWilder(closes, MathMax(1, InpRsiLen), rsiArr);
   CalcSma(volumes, MathMax(1, InpVolLookback), volSma);

   double floorVal = MinPriceFloor();
   CalcAtrRma(rates, 50, floorVal, atr50);
   CalcAtrRma(rates, MathMax(1, InpSlAtrLen), floorVal, slAtrArr);
   CalcAtrRma(rates, MathMax(1, InpSlBufferLen), floorVal, slBufArr);
   for(int i = 0; i < n; i++)
   {
      slAtrArr[i] *= InpSlAtrMult;
      slBufArr[i] *= InpSlBufferMult;
   }

   // Bar eval values on confirmed bar
   double barOpen  = rates[evalIdx].open;
   double barHigh  = rates[evalIdx].high;
   double barLow   = rates[evalIdx].low;
   double barClose = rates[evalIdx].close;
   double barVol   = volumes[evalIdx];
   datetime barTime = rates[evalIdx].time;

   double effPressure, effBody, effSpike;
   GetModeThresholds(effPressure, effBody, effSpike);

   double rng = MathMax(barHigh - barLow, floorVal);
   double closePos = (barClose - barLow) / rng;
   bool isGreen = (barClose >= barOpen);
   double buyPct  = isGreen ? MathMax(50.0, 100.0 * closePos) : MathMin(50.0, 100.0 * closePos);
   double sellPct = 100.0 - buyPct;
   double bodyPct = (100.0 * MathAbs(barClose - barOpen)) / rng;

   bool isStrongBull = (barClose > barOpen && bodyPct >= effBody && barClose > (barHigh + barLow) * 0.5);
   bool isStrongBear = (barClose < barOpen && bodyPct >= effBody && barClose < (barHigh + barLow) * 0.5);

   double volAvg = volSma[evalIdx];
   double volMin = InpUseCustomVol ? InpCustomMinVol : (volAvg * effSpike);
   double volMax = InpUseCustomVol ? InpCustomMaxVol : (volAvg * InpMaxVolMult);
   bool volSpike = (!InpUseVolumeFilter) || (barVol > volMin && (!InpUseMaxVol || barVol <= volMax));

   bool trendOkL = (!InpUseTrendFilter) || (barClose > ema200[evalIdx]);
   bool trendOkS = (!InpUseTrendFilter) || (barClose < ema200[evalIdx]);

   double ml = macdLine[evalIdx];
   double ms = macdSig[evalIdx];
   double mh = macdHist[evalIdx];
   bool macdOkL = (!InpUseMacdFilter) ||
                  (InpMacdMode == AMB_MACD_HIST ? mh > 0.0 :
                   InpMacdMode == AMB_MACD_CROSS ? ml > ms : ml > 0.0);
   bool macdOkS = (!InpUseMacdFilter) ||
                  (InpMacdMode == AMB_MACD_HIST ? mh < 0.0 :
                   InpMacdMode == AMB_MACD_CROSS ? ml < ms : ml < 0.0);

   bool inSession = IsInIstSession(barTime);

   bool rawBuy  = (InpUseVPSignal && InpEnableBuySell && isStrongBull && buyPct  >= effPressure && volSpike && trendOkL && macdOkL && inSession);
   bool rawSell = (InpUseVPSignal && InpEnableBuySell && isStrongBear && sellPct >= effPressure && volSpike && trendOkS && macdOkS && inSession);

   // Update HUD stats
   g_hudBuyPct      = buyPct;
   g_hudSellPct     = sellPct;
   g_hudBodyPct     = bodyPct;
   g_hudVolNow      = barVol;
   g_hudMacdHist    = mh;
   g_hudRsi         = rsiArr[evalIdx];
   g_hudEma200      = ema200[evalIdx];
   g_hudSessionOpen = inSession;
   g_hudVolOk       = volSpike;
   g_hudTrendOk     = (trendOkL || trendOkS);
   g_hudMacdOk      = (macdOkL || macdOkS);

   // 1) Check Open Trade Reversal Exits (RSI Exit / EMA 3/5 Exit / Close-mode SL)
   int openDir; double openEntry, openSl, openTp; datetime openTime;
   ulong ticket = FindOpenPosition(openDir, openEntry, openSl, openTp, openTime);
   if(ticket != 0)
   {
      int entryBarShift = iBarShift(_Symbol, PERIOD_CURRENT, openTime, false);
      int barsInTrade = (entryBarShift >= 1) ? (entryBarShift - 1) : 0;

      // Close-mode SL backup
      if(InpSlTrigger == AMB_TRIG_CLOSE && g_openInitSl > 0.0)
      {
         bool closeSlHit = (openDir == 1) ? (barClose <= g_openInitSl) : (barClose >= g_openInitSl);
         if(closeSlHit)
         {
            g_trade.PositionClose(ticket);
            g_hudStatus = "SL HIT (CLOSE)";
            Print("AMB CLOSE-MODE SL EXIT ticket=", ticket);
            return;
         }
      }

      if(barsInTrade >= InpRevExitMinBars)
      {
         // RSI extreme exit
         if(InpUseRsiExit && (rsiArr[evalIdx] > InpRsiOB || rsiArr[evalIdx] < InpRsiOS))
         {
            g_trade.PositionClose(ticket);
            g_hudStatus = "RSI EXIT (" + DoubleToString(rsiArr[evalIdx], 1) + ")";
            Print("AMB RSI EXIT ticket=", ticket, " rsi=", rsiArr[evalIdx]);
            return;
         }

         // EMA 3/5 reversal streak exit (exact barssince logic)
         if(InpUseEmaExit)
         {
            int downStreak = 0;
            int upStreak   = 0;
            for(int k = evalIdx; k >= 0; k--)
            {
               if(ema3[k] < ema5[k]) downStreak++;
               else break;
            }
            for(int k = evalIdx; k >= 0; k--)
            {
               if(ema3[k] > ema5[k]) upStreak++;
               else break;
            }
            bool emaExitHit =
               (openDir == 1  && downStreak >= InpRevExitConfirm && downStreak <= barsInTrade) ||
               (openDir == -1 && upStreak   >= InpRevExitConfirm && upStreak   <= barsInTrade);
            if(emaExitHit)
            {
               g_trade.PositionClose(ticket);
               g_hudStatus = "EMA 3/5 EXIT";
               Print("AMB EMA 3/5 EXIT ticket=", ticket, " down=", downStreak, " up=", upStreak);
               return;
            }
         }
      }

      // If single trade rule is on, don't open another trade while one is running
      if(InpOneTradePerSym)
      {
         g_pending.active = false;
         g_hudWaitBars = 0;
         return;
      }
   }

   // 2) Resolve Pending Retest Signal (if active)
   if(g_pending.active)
   {
      int sigShift = iBarShift(_Symbol, PERIOD_CURRENT, g_pending.sigTime, false);
      int barsWaited = (sigShift >= 1) ? (sigShift - 1) : 1;
      g_hudWaitBars = MathMin(barsWaited, InpRetestMaxBars);

      bool isInvalid = (g_pending.dir == 1) ? (barClose < g_pending.pendingSL) : (barClose > g_pending.pendingSL);
      bool isTimeout = (barsWaited >= InpRetestMaxBars);

      double sigLevel = (g_pending.dir == 1) ? g_pending.sigLow : g_pending.sigHigh;
      bool candleTouch = (g_pending.dir == 1) ? (barLow <= sigLevel) : (barHigh >= sigLevel);

      double maxDist = atr50[evalIdx] * InpRetestZoneMaxAtr;
      double mtfTol  = atr50[evalIdx] * InpMtfTouchTolAtr;
      bool zoneTouch = false;
      bool levelTouch = false;

      if(InpUseZoneRetest || InpUseMtfRetest)
      {
         SrZone demZones[], supZones[];
         int demCount = 0, supCount = 0;
         bool hasCSup = false, hasCRes = false;
         double cSup = 0.0, cRes = 0.0;
         BuildChartSrAndZones(rates, atr50, evalIdx, demZones, demCount, supZones, supCount, hasCSup, cSup, hasCRes, cRes);

         if(InpUseZoneRetest)
         {
            zoneTouch = (g_pending.dir == 1)
                        ? TouchZoneBuy(demZones, demCount, barLow, barHigh, g_pending.pendingEntry, maxDist)
                        : TouchZoneSell(supZones, supCount, barLow, barHigh, g_pending.pendingEntry, maxDist);
         }

         if(InpUseMtfRetest)
         {
            int barSec = PeriodSeconds(PERIOD_CURRENT);
            datetime barCloseTime = barTime + (barSec > 0 ? barSec : 60) - 1;

            bool hs1, hr1, hs2, hr2, hs3, hr3;
            double s1, r1, s2, r2, s3, r3;
            GetLatestMtfPivots(InpMtfTf1, InpMtfSwingLen, barCloseTime, hs1, s1, hr1, r1);
            GetLatestMtfPivots(InpMtfTf2, InpMtfSwingLen, barCloseTime, hs2, s2, hr2, r2);
            GetLatestMtfPivots(InpMtfTf3, InpMtfSwingLen, barCloseTime, hs3, s3, hr3, r3);

            if(g_pending.dir == 1)
            {
               levelTouch =
                  TouchLevelBuy(barLow, barHigh, hasCSup, cSup, mtfTol, g_pending.pendingEntry, maxDist) ||
                  TouchLevelBuy(barLow, barHigh, hs1, s1, mtfTol, g_pending.pendingEntry, maxDist) ||
                  TouchLevelBuy(barLow, barHigh, hs2, s2, mtfTol, g_pending.pendingEntry, maxDist) ||
                  TouchLevelBuy(barLow, barHigh, hs3, s3, mtfTol, g_pending.pendingEntry, maxDist);
            }
            else
            {
               levelTouch =
                  TouchLevelSell(barLow, barHigh, hasCRes, cRes, mtfTol, g_pending.pendingEntry, maxDist) ||
                  TouchLevelSell(barLow, barHigh, hr1, r1, mtfTol, g_pending.pendingEntry, maxDist) ||
                  TouchLevelSell(barLow, barHigh, hr2, r2, mtfTol, g_pending.pendingEntry, maxDist) ||
                  TouchLevelSell(barLow, barHigh, hr3, r3, mtfTol, g_pending.pendingEntry, maxDist);
            }
         }
      }

      bool rejectOk = (!InpUseRetestReject) || (g_pending.dir == 1 ? (barClose > barOpen) : (barClose < barOpen));
      bool touched  = (candleTouch || zoneTouch || levelTouch) && rejectOk;
      bool macdFail = (InpUseMacdFilter && InpUseMacdRetest && touched &&
                       (g_pending.dir == 1 ? !macdOkL : !macdOkS));

      if(isInvalid || isTimeout)
      {
         g_hudStatus = isInvalid ? "CANCEL: PAST SL" : "CANCEL: TIMEOUT";
         g_pending.active = false;
         g_hudWaitBars = 0;
      }
      else if(touched && macdFail)
      {
         g_hudStatus = "CANCEL: MACD FAIL";
         g_pending.active = false;
         g_hudWaitBars = 0;
      }
      else if(touched)
      {
         // Stale signal filter
         double refBase = g_pending.pendingEntry;
         double refTpDist = MathAbs(g_pending.pendingTP - refBase);
         bool staleHit = false;
         if(InpUseStaleFilter && refTpDist > 0.0)
         {
            double stalePct = (g_pending.dir == 1)
                              ? ((barClose - refBase) / refTpDist) * 100.0
                              : ((refBase - barClose) / refTpDist) * 100.0;
            if(stalePct >= InpStaleMaxPct) staleHit = true;
         }

         if(staleHit)
         {
            g_hudStatus = "CANCEL: STALE >" + DoubleToString(InpStaleMaxPct, 0) + "%";
            g_pending.active = false;
            g_hudWaitBars = 0;
         }
         else
         {
            double lEntry = g_pending.pendingEntry;
            double lSl    = g_pending.pendingSL;
            double lTp    = g_pending.pendingTP;
            if(InpEntryLockMode == AMB_LOCK_RETEST_CANDLE)
            {
               lEntry = NormPx(barClose);
               CalcLevels(barClose, barLow, barHigh, g_pending.dir, slAtrArr[evalIdx], slBufArr[evalIdx], lSl, lTp);
            }
            string tag = ((zoneTouch || levelTouch) && !candleTouch) ? "SR-RETEST" : "RETEST";
            ExecuteTrade(g_pending.dir, lEntry, lSl, lTp, barLow, barHigh, slAtrArr[evalIdx], slBufArr[evalIdx], tag);
            g_pending.active = false;
            g_hudWaitBars = 0;
         }
      }
      else
      {
         g_hudStatus = (g_pending.dir == 1 ? "WAIT BUY RETEST " : "WAIT SELL RETEST ") +
                       IntegerToString(g_hudWaitBars) + "/" + IntegerToString(InpRetestMaxBars);
      }
      return;
   }

   // 3) Check for New Signal
   if(rawBuy || rawSell)
   {
      int dir = rawBuy ? 1 : -1;
      double slL, tpL;
      CalcLevels(barClose, barLow, barHigh, dir, slAtrArr[evalIdx], slBufArr[evalIdx], slL, tpL);

      if(InpUseRetest)
      {
         g_pending.active         = true;
         g_pending.dir            = dir;
         g_pending.sigTime        = barTime;
         g_pending.sigHigh        = barHigh;
         g_pending.sigLow         = barLow;
         g_pending.pendingEntry   = NormPx(barClose);
         g_pending.pendingSL      = slL;
         g_pending.pendingTP      = tpL;
         g_pending.pendingVP      = (dir == 1 ? buyPct : sellPct);
         g_pending.pendingBodyPct = bodyPct;
         g_pending.pendingVolOk   = volSpike;
         g_pending.pendingTrendOk = (dir == 1 ? trendOkL : trendOkS);
         g_hudWaitBars = 1;
         g_hudStatus = (dir == 1 ? "PENDING BUY @ " : "PENDING SELL @ ") + DoubleToString(NormPx(barClose), (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS));
         Print("AMB NEW PENDING ", (dir == 1 ? "BUY" : "SELL"), " entry=", g_pending.pendingEntry, " SL=", slL, " TP=", tpL);
      }
      else
      {
         ExecuteTrade(dir, NormPx(barClose), slL, tpL, barLow, barHigh, slAtrArr[evalIdx], slBufArr[evalIdx], "DIRECT");
      }
   }
   else
   {
      g_hudStatus = inSession ? "SCANNING LIVE" : "SESSION CLOSED";
   }
}

//+------------------------------------------------------------------+
//| Helper: Fast MTF pivot preload for 5000-bar backtest             |
//+------------------------------------------------------------------+
void PreloadMtfPivots(ENUM_TIMEFRAMES tf, int swingLen, int maxBars,
                      datetime &confTimes[], double &prices[], int &kinds[], int &count)
{
   count = 0;
   ArrayResize(confTimes, 0);
   ArrayResize(prices, 0);
   ArrayResize(kinds, 0); // 1 = support, -1 = resistance

   int sLen = MathMax(2, swingLen);
   MqlRates mtfRates[];
   ArraySetAsSeries(mtfRates, false);
   int copied = CopyRates(_Symbol, tf, 0, maxBars, mtfRates);
   if(copied < sLen * 2 + 2) return;

   int tfSec = PeriodSeconds(tf);
   if(tfSec <= 0) tfSec = 60;

   int cap = MathMax(32, copied);
   ArrayResize(confTimes, cap);
   ArrayResize(prices, cap);
   ArrayResize(kinds, cap);

   for(int p = sLen; p < copied - sLen; p++)
   {
      datetime confirmCloseTime = mtfRates[p + sLen].time + tfSec - 1;
      bool isPH = true;
      bool isPL = true;
      double phVal = mtfRates[p].high;
      double plVal = mtfRates[p].low;
      for(int k = p - sLen; k <= p + sLen; k++)
      {
         if(k == p) continue;
         if(mtfRates[k].high >= phVal) isPH = false;
         if(mtfRates[k].low  <= plVal) isPL = false;
         if(!isPH && !isPL) break;
      }
      if(isPH && count < cap)
      {
         confTimes[count] = confirmCloseTime;
         prices[count]    = phVal;
         kinds[count]     = -1;
         count++;
      }
      if(isPL && count < cap)
      {
         confTimes[count] = confirmCloseTime;
         prices[count]    = plVal;
         kinds[count]     = 1;
         count++;
      }
   }
}

void MtfLevelsAt(const datetime &confTimes[], const double &prices[], const int &kinds[], int count,
                 int &cursor, bool &hasSup, double &supPx, bool &hasRes, double &resPx, datetime beforeTime)
{
   while(cursor < count && confTimes[cursor] <= beforeTime)
   {
      if(kinds[cursor] == 1) { hasSup = true; supPx = prices[cursor]; }
      else                   { hasRes = true; resPx = prices[cursor]; }
      cursor++;
   }
}

//+------------------------------------------------------------------+
//| Historical 5000-Bar Backtest Engine (Min 10-Day Accuracy & PnL)  |
//+------------------------------------------------------------------+
void RunBacktestHistory()
{
   int reqBars = MathMax(300, InpCalcBars);
   MqlRates rates[];
   ArraySetAsSeries(rates, false);
   int n = CopyRates(_Symbol, PERIOD_CURRENT, 0, reqBars, rates);
   if(n < 240) return;

   g_btBarsUsed = n;
   double totalSpanSec = (double)(rates[n - 1].time - rates[0].time);
   g_btDaysSpan = MathMax(0.0, totalSpanSec / 86400.0);

   double closes[], volumes[];
   ArrayResize(closes, n);
   ArrayResize(volumes, n);
   for(int i = 0; i < n; i++)
   {
      closes[i]  = rates[i].close;
      volumes[i] = (double)rates[i].tick_volume;
   }

   double ema200[], macdFastArr[], macdSlowArr[], macdLine[], macdSig[], macdHist[];
   double ema3[], ema5[], rsiArr[], volSma[];
   double atr50[], slAtrArr[], slBufArr[];

   if(InpColorMaType == AMB_MA_SMA) CalcSma(closes, InpColorMaLen, ema200);
   else                             CalcEma(closes, InpColorMaLen, ema200);

   CalcEma(closes, MathMax(1, InpMacdFast), macdFastArr);
   CalcEma(closes, MathMax(2, InpMacdSlow), macdSlowArr);
   ArrayResize(macdLine, n);
   for(int i = 0; i < n; i++) macdLine[i] = macdFastArr[i] - macdSlowArr[i];
   CalcEma(macdLine, MathMax(1, InpMacdSig), macdSig);
   ArrayResize(macdHist, n);
   for(int i = 0; i < n; i++) macdHist[i] = macdLine[i] - macdSig[i];

   CalcEma(closes, 3, ema3);
   CalcEma(closes, 5, ema5);
   CalcRsiWilder(closes, MathMax(1, InpRsiLen), rsiArr);
   CalcSma(volumes, MathMax(1, InpVolLookback), volSma);

   double floorVal = MinPriceFloor();
   CalcAtrRma(rates, 50, floorVal, atr50);
   CalcAtrRma(rates, MathMax(1, InpSlAtrLen), floorVal, slAtrArr);
   CalcAtrRma(rates, MathMax(1, InpSlBufferLen), floorVal, slBufArr);
   for(int i = 0; i < n; i++)
   {
      slAtrArr[i] *= InpSlAtrMult;
      slBufArr[i] *= InpSlBufferMult;
   }

   // Precompute EMA 3/5 streaks for O(1) lookup
   int downStreakArr[], upStreakArr[];
   ArrayResize(downStreakArr, n);
   ArrayResize(upStreakArr, n);
   int ds = 0, us = 0;
   for(int i = 0; i < n; i++)
   {
      if(ema3[i] < ema5[i]) ds++; else ds = 0;
      if(ema3[i] > ema5[i]) us++; else us = 0;
      downStreakArr[i] = ds;
      upStreakArr[i]   = us;
   }

   // Preload MTF pivots once (fast linear cursor scan)
   int tfSec = PeriodSeconds(PERIOD_CURRENT);
   if(tfSec <= 0) tfSec = 300;
   int m1Bars = (int)MathMin(25000.0, MathMax(1000.0, (totalSpanSec / 60.0) + 120.0));
   int m15Bars = (int)MathMin(4000.0, MathMax(400.0, (totalSpanSec / 900.0) + 80.0));
   int m30Bars = (int)MathMin(3000.0, MathMax(300.0, (totalSpanSec / 1800.0) + 80.0));

   datetime m1T[], m15T[], m30T[];
   double   m1P[], m15P[], m30P[];
   int      m1K[], m15K[], m30K[];
   int      m1C = 0, m15C = 0, m30C = 0;
   if(InpUseMtfRetest)
   {
      PreloadMtfPivots(InpMtfTf1, InpMtfSwingLen, m1Bars,  m1T,  m1P,  m1K,  m1C);
      PreloadMtfPivots(InpMtfTf2, InpMtfSwingLen, m15Bars, m15T, m15P, m15K, m15C);
      PreloadMtfPivots(InpMtfTf3, InpMtfSwingLen, m30Bars, m30T, m30P, m30K, m30C);
   }
   int cur1 = 0, cur15 = 0, cur30 = 0;
   bool hs1 = false, hr1 = false, hs2 = false, hr2 = false, hs3 = false, hr3 = false;
   double s1 = 0.0, r1 = 0.0, s2 = 0.0, r2 = 0.0, s3 = 0.0, r3 = 0.0;

   // Incremental Chart S/R & OB zones
   SrZone demZones[64], supZones[64];
   int demCount = 0, supCount = 0;
   bool hasCSup = false, hasCRes = false;
   double cSup = 0.0, cRes = 0.0;
   int swingLen = MathMax(2, InpSwingLength);

   // Cutoffs for 10D / Day / Week / Month
   datetime latestTime = rates[n - 1].time;
   datetime histCutoff = (InpHistDays > 0) ? (latestTime - InpHistDays * 86400) : rates[0].time;
   MqlDateTime ldt;
   TimeToStruct(latestTime, ldt);
   int latestDayKey = ldt.year * 1000 + ldt.day_of_year;
   int latestMonKey = ldt.year * 100 + ldt.mon;
   datetime dayStart  = latestTime - (ldt.hour * 3600 + ldt.min * 60 + ldt.sec);
   int daysSinceMon   = (ldt.day_of_week == 0) ? 6 : (ldt.day_of_week - 1);
   datetime weekStart = dayStart - daysSinceMon * 86400;

   // Reset stats
   int totTrades = 0, totWins = 0, totLosses = 0, totBe = 0;
   int totTp = 0, totSl = 0, totEmaW = 0, totEmaL = 0, totRsiW = 0, totRsiL = 0;
   double totPnl = 0.0, dayPnl = 0.0, weekPnl = 0.0, monthPnl = 0.0;

   double effPressure, effBody, effSpike;
   GetModeThresholds(effPressure, effBody, effSpike);

   // Simulation state
   bool   pActive = false;
   int    pDir = 0, pSigIdx = 0;
   double pSigHi = 0.0, pSigLo = 0.0, pEntry = 0.0, pSl = 0.0, pTp = 0.0;

   bool   tActive = false;
   int    tDir = 0, tEntryBar = 0;
   double tEntry = 0.0, tSl = 0.0, tTp = 0.0, tBest = 0.0;
   bool   tBeDone = false;

   for(int i = 0; i < n - 1; i++)
   {
      datetime bTime = rates[i].time;
      datetime bCloseTime = bTime + tfSec - 1;
      double bOpen = rates[i].open, bHigh = rates[i].high, bLow = rates[i].low, bClose = rates[i].close;
      double bVol  = volumes[i];

      // Update incremental Chart OB Zones & S/R pivots
      if(i >= swingLen * 2)
      {
         int pIdx = i - swingLen;
         bool isPH = true, isPL = true;
         double ph = rates[pIdx].high, pl = rates[pIdx].low;
         for(int k = pIdx - swingLen; k <= pIdx + swingLen; k++)
         {
            if(k == pIdx) continue;
            if(rates[k].high >= ph) isPH = false;
            if(rates[k].low  <= pl) isPL = false;
            if(!isPH && !isPL) break;
         }
         double atrBuf = atr50[i] * ((double)InpBoxWidth / 10.0);
         if(isPH)
         {
            hasCRes = true; cRes = ph;
            double bTop = ph, bBot = NormPx(ph - atrBuf);
            double poi = (bTop + bBot) * 0.5;
            if(HasObOverlap(poi, supZones, supCount, atr50[i]))
            {
               if(supCount < 64)
               {
                  supZones[supCount].top = bTop; supZones[supCount].bottom = bBot;
                  supZones[supCount].startIdx = pIdx; supZones[supCount].broken = false;
                  supCount++;
               }
               int act = 0;
               for(int m = 0; m < supCount; m++) if(!supZones[m].broken) act++;
               if(act > 5)
               {
                  for(int m = 0; m < supCount; m++)
                     if(!supZones[m].broken) { supZones[m].broken = true; break; }
               }
            }
         }
         else if(isPL)
         {
            hasCSup = true; cSup = pl;
            double bBot = pl, bTop = NormPx(pl + atrBuf);
            double poi = (bTop + bBot) * 0.5;
            if(HasObOverlap(poi, demZones, demCount, atr50[i]))
            {
               if(demCount < 64)
               {
                  demZones[demCount].top = bTop; demZones[demCount].bottom = bBot;
                  demZones[demCount].startIdx = pIdx; demZones[demCount].broken = false;
                  demCount++;
               }
               int act = 0;
               for(int m = 0; m < demCount; m++) if(!demZones[m].broken) act++;
               if(act > 5)
               {
                  for(int m = 0; m < demCount; m++)
                     if(!demZones[m].broken) { demZones[m].broken = true; break; }
               }
            }
         }
      }
      for(int m = 0; m < supCount; m++)
         if(!supZones[m].broken && supZones[m].startIdx + swingLen < i && bClose >= supZones[m].top)
            supZones[m].broken = true;
      for(int m = 0; m < demCount; m++)
         if(!demZones[m].broken && demZones[m].startIdx + swingLen < i && bClose <= demZones[m].bottom)
            demZones[m].broken = true;

      // Advance MTF pivot cursors
      if(InpUseMtfRetest)
      {
         MtfLevelsAt(m1T,  m1P,  m1K,  m1C,  cur1,  hs1, s1, hr1, r1, bCloseTime);
         MtfLevelsAt(m15T, m15P, m15K, m15C, cur15, hs2, s2, hr2, r2, bCloseTime);
         MtfLevelsAt(m30T, m30P, m30K, m30C, cur30, hs3, s3, hr3, r3, bCloseTime);
      }

      if(i < 25) continue;

      // A) Manage Active Simulated Trade
      if(tActive && i > tEntryBar)
      {
         bool slHit = (tDir == 1)
                      ? (InpSlTrigger == AMB_TRIG_WICK ? (bLow <= tSl) : (bClose <= tSl))
                      : (InpSlTrigger == AMB_TRIG_WICK ? (bHigh >= tSl) : (bClose >= tSl));
         bool tpHit = (tDir == 1) ? (bHigh >= tTp) : (bLow <= tTp);
         int barsInTrade = i - tEntryBar;
         bool canRev = (barsInTrade >= InpRevExitMinBars);
         bool rsiEx = InpUseRsiExit && canRev && (rsiArr[i] > InpRsiOB || rsiArr[i] < InpRsiOS);
         bool emaEx = InpUseEmaExit && canRev &&
                      ((tDir == 1  && downStreakArr[i] >= InpRevExitConfirm && downStreakArr[i] <= barsInTrade) ||
                       (tDir == -1 && upStreakArr[i]   >= InpRevExitConfirm && upStreakArr[i]   <= barsInTrade));

         bool closed = false;
         double pnlPts = 0.0;
         int kind = 0; // 1=TP, 2=SL, 3=BE, 4=RSI, 5=EMA

         if(slHit)
         {
            closed = true;
            pnlPts = (tDir == 1) ? (tSl - tEntry) : (tEntry - tSl);
            kind   = tBeDone ? 3 : 2;
         }
         else if(tpHit)
         {
            closed = true;
            pnlPts = MathAbs(tTp - tEntry);
            kind   = 1;
         }
         else if(rsiEx)
         {
            closed = true;
            pnlPts = (tDir == 1) ? (bClose - tEntry) : (tEntry - bClose);
            kind   = 4;
         }
         else if(emaEx)
         {
            closed = true;
            pnlPts = (tDir == 1) ? (bClose - tEntry) : (tEntry - bClose);
            kind   = 5;
         }

         if(closed)
         {
            tActive = false;
            double pnlUsd = pnlPts * InpDollarPer1;
            totTrades++;
            totPnl += pnlUsd;
            MqlDateTime bdt; TimeToStruct(bTime, bdt);
            if(bdt.year * 1000 + bdt.day_of_year == latestDayKey) dayPnl += pnlUsd;
            if(bTime >= weekStart) weekPnl += pnlUsd;
            if(bdt.year * 100 + bdt.mon == latestMonKey) monthPnl += pnlUsd;

            if(kind == 1)      { totWins++; totTp++; }
            else if(kind == 2) { totLosses++; totSl++; }
            else if(kind == 3) { totBe++; if(pnlUsd >= 0) totWins++; else totLosses++; }
            else if(kind == 4) { if(pnlUsd > 0) { totWins++; totRsiW++; } else { totLosses++; totRsiL++; } }
            else if(kind == 5) { if(pnlUsd > 0) { totWins++; totEmaW++; } else { totLosses++; totEmaL++; } }
         }
         else if(InpUseBreakEven)
         {
            tBest = (tDir == 1) ? MathMax(tBest, bHigh) : MathMin(tBest, bLow);
            double beProf = (tDir == 1) ? (tBest - tEntry) : (tEntry - tBest);
            if(beProf >= InpBeTriggerUsd)
            {
               double trSl = (tDir == 1) ? (tBest - InpBeTrailUsd) : (tBest + InpBeTrailUsd);
               double nSl  = (tDir == 1) ? MathMax(trSl, tEntry) : MathMin(trSl, tEntry);
               bool imp = (tDir == 1) ? (nSl > tSl) : (nSl < tSl);
               if(imp) { tSl = NormPx(nSl); tBeDone = true; }
            }
         }
      }

      // Compute bar signal factors
      double rng = MathMax(bHigh - bLow, floorVal);
      double closePos = (bClose - bLow) / rng;
      bool isGreen = (bClose >= bOpen);
      double buyPct = isGreen ? MathMax(50.0, 100.0 * closePos) : MathMin(50.0, 100.0 * closePos);
      double sellPct = 100.0 - buyPct;
      double bodyPct = (100.0 * MathAbs(bClose - bOpen)) / rng;
      bool isStrongBull = (bClose > bOpen && bodyPct >= effBody && bClose > (bHigh + bLow) * 0.5);
      bool isStrongBear = (bClose < bOpen && bodyPct >= effBody && bClose < (bHigh + bLow) * 0.5);

      double volAvg = volSma[i];
      double volMin = InpUseCustomVol ? InpCustomMinVol : (volAvg * effSpike);
      double volMax = InpUseCustomVol ? InpCustomMaxVol : (volAvg * InpMaxVolMult);
      bool volOk = (!InpUseVolumeFilter) || (bVol > volMin && (!InpUseMaxVol || bVol <= volMax));
      bool trendOkL = (!InpUseTrendFilter) || (bClose > ema200[i]);
      bool trendOkS = (!InpUseTrendFilter) || (bClose < ema200[i]);
      double ml = macdLine[i], ms = macdSig[i], mh = macdHist[i];
      bool macdOkL = (!InpUseMacdFilter) || (InpMacdMode == AMB_MACD_HIST ? mh > 0.0 : InpMacdMode == AMB_MACD_CROSS ? ml > ms : ml > 0.0);
      bool macdOkS = (!InpUseMacdFilter) || (InpMacdMode == AMB_MACD_HIST ? mh < 0.0 : InpMacdMode == AMB_MACD_CROSS ? ml < ms : ml < 0.0);
      bool inSess = IsInIstSession(bTime);
      bool inHist = (bTime >= histCutoff);

      // B) Resolve Pending Retest
      if(pActive && !tActive)
      {
         bool isInv = (pDir == 1) ? (bClose < pSl) : (bClose > pSl);
         bool isTo  = (i - pSigIdx >= InpRetestMaxBars);
         double sLvl = (pDir == 1) ? pSigLo : pSigHi;
         bool cTouch = (pDir == 1) ? (bLow <= sLvl) : (bHigh >= sLvl);
         double maxD = atr50[i] * InpRetestZoneMaxAtr;
         double mTol = atr50[i] * InpMtfTouchTolAtr;
         bool zTouch = InpUseZoneRetest &&
                       (pDir == 1 ? TouchZoneBuy(demZones, demCount, bLow, bHigh, pEntry, maxD)
                                  : TouchZoneSell(supZones, supCount, bLow, bHigh, pEntry, maxD));
         bool lTouch = false;
         if(InpUseMtfRetest)
         {
            if(pDir == 1)
               lTouch = TouchLevelBuy(bLow, bHigh, hasCSup, cSup, mTol, pEntry, maxD) ||
                        TouchLevelBuy(bLow, bHigh, hs1, s1, mTol, pEntry, maxD) ||
                        TouchLevelBuy(bLow, bHigh, hs2, s2, mTol, pEntry, maxD) ||
                        TouchLevelBuy(bLow, bHigh, hs3, s3, mTol, pEntry, maxD);
            else
               lTouch = TouchLevelSell(bLow, bHigh, hasCRes, cRes, mTol, pEntry, maxD) ||
                        TouchLevelSell(bLow, bHigh, hr1, r1, mTol, pEntry, maxD) ||
                        TouchLevelSell(bLow, bHigh, hr2, r2, mTol, pEntry, maxD) ||
                        TouchLevelSell(bLow, bHigh, hr3, r3, mTol, pEntry, maxD);
         }
         bool rejOk = (!InpUseRetestReject) || (pDir == 1 ? (bClose > bOpen) : (bClose < bOpen));
         bool touched = (cTouch || zTouch || lTouch) && rejOk;
         bool macdFail = (InpUseMacdFilter && InpUseMacdRetest && touched && (pDir == 1 ? !macdOkL : !macdOkS));

         if(isInv || isTo || (touched && macdFail))
         {
            pActive = false;
         }
         else if(touched)
         {
            double tpDist = MathAbs(pTp - pEntry);
            bool stale = false;
            if(InpUseStaleFilter && tpDist > 0.0)
            {
               double stPct = (pDir == 1) ? ((bClose - pEntry) / tpDist) * 100.0 : ((pEntry - bClose) / tpDist) * 100.0;
               if(stPct >= InpStaleMaxPct) stale = true;
            }
            if(!stale)
            {
               double lE = pEntry, lS = pSl, lT = pTp;
               if(InpEntryLockMode == AMB_LOCK_RETEST_CANDLE)
               {
                  lE = NormPx(bClose);
                  CalcLevels(bClose, bLow, bHigh, pDir, slAtrArr[i], slBufArr[i], lS, lT);
               }
               tActive = true; tDir = pDir; tEntry = lE; tSl = lS; tTp = lT;
               tBest = lE; tEntryBar = i; tBeDone = false;
            }
            pActive = false;
         }
      }

      // C) New Signal inside History Window
      if(!pActive && !tActive && inHist)
      {
         bool rBuy  = (InpUseVPSignal && InpEnableBuySell && isStrongBull && buyPct  >= effPressure && volOk && trendOkL && macdOkL && inSess);
         bool rSell = (InpUseVPSignal && InpEnableBuySell && isStrongBear && sellPct >= effPressure && volOk && trendOkS && macdOkS && inSess);
         if(rBuy || rSell)
         {
            int dir = rBuy ? 1 : -1;
            double sL, tL;
            CalcLevels(bClose, bLow, bHigh, dir, slAtrArr[i], slBufArr[i], sL, tL);
            if(InpUseRetest)
            {
               pActive = true; pDir = dir; pSigIdx = i;
               pSigHi = bHigh; pSigLo = bLow;
               pEntry = NormPx(bClose); pSl = sL; pTp = tL;
            }
            else
            {
               tActive = true; tDir = dir; tEntry = NormPx(bClose); tSl = sL; tTp = tL;
               tBest = tEntry; tEntryBar = i; tBeDone = false;
            }
         }
      }
   }

   g_btTrades   = totTrades;
   g_btWins     = totWins;
   g_btLosses   = totLosses;
   g_btBe       = totBe;
   g_btTp       = totTp;
   g_btSl       = totSl;
   g_btEmaW     = totEmaW;
   g_btEmaL     = totEmaL;
   g_btRsiW     = totRsiW;
   g_btRsiL     = totRsiL;
   g_btNetPnl   = totPnl;
   g_btDayPnl   = dayPnl;
   g_btWeekPnl  = weekPnl;
   g_btMonthPnl = monthPnl;
   g_btWinRate  = (totTrades > 0) ? ((double)totWins * 100.0 / (double)totTrades) : 0.0;
}

//+------------------------------------------------------------------+
//| Compact On-Chart HUD                                             |
//+------------------------------------------------------------------+
void SetHudLabel(string name, int x, int y, string text, color clr, int fontSize = 9, bool bold = false)
{
   string objName = HUD_PREFIX + name;
   if(ObjectFind(0, objName) < 0)
   {
      ObjectCreate(0, objName, OBJ_LABEL, 0, 0, 0);
      ObjectSetInteger(0, objName, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetInteger(0, objName, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, objName, OBJPROP_HIDDEN, true);
   }
   ObjectSetInteger(0, objName, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, objName, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, objName, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, objName, OBJPROP_FONTSIZE, fontSize);
   ObjectSetString(0, objName, OBJPROP_FONT, bold ? "Arial Bold" : "Consolas");
   ObjectSetString(0, objName, OBJPROP_TEXT, text);
}

void DrawHud()
{
   if(!InpShowHud) return;
   string bgName = HUD_PREFIX + "BG";
   if(ObjectFind(0, bgName) < 0)
   {
      ObjectCreate(0, bgName, OBJ_RECTANGLE_LABEL, 0, 0, 0);
      ObjectSetInteger(0, bgName, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetInteger(0, bgName, OBJPROP_XDISTANCE, 12);
      ObjectSetInteger(0, bgName, OBJPROP_YDISTANCE, 18);
      ObjectSetInteger(0, bgName, OBJPROP_XSIZE, 305);
      ObjectSetInteger(0, bgName, OBJPROP_YSIZE, 298);
      ObjectSetInteger(0, bgName, OBJPROP_BGCOLOR, C'18,22,30');
      ObjectSetInteger(0, bgName, OBJPROP_BORDER_COLOR, C'234,88,12');
      ObjectSetInteger(0, bgName, OBJPROP_BORDER_TYPE, BORDER_FLAT);
      ObjectSetInteger(0, bgName, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, bgName, OBJPROP_HIDDEN, true);
   }

   int d = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   int spreadPts = (int)SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);

   SetHudLabel("TITLE", 22, 26, "AMB PRO NATIVE EA (V2.5)", C'251,146,60', 10, true);
   SetHudLabel("STAT",  22, 46, "Status : " + g_hudStatus, C'250,204,21', 8, false);
   SetHudLabel("SYM",   22, 62, "Symbol : " + _Symbol + " | Sprd: " + IntegerToString(spreadPts) + " pts", clrWhite, 8, false);
   SetHudLabel("RISK",  22, 78, "SL/TP  : $" + DoubleToString(InpSlManualUsd, 2) + " / $" + DoubleToString(InpTpManualUsd, 2) +
                                " | BE: $" + DoubleToString(InpBeTriggerUsd, 2), C'148,163,184', 8, false);
   SetHudLabel("PRES",  22, 96, "Press  : B " + DoubleToString(g_hudBuyPct, 0) + "% / S " + DoubleToString(g_hudSellPct, 0) +
                                "% | Body " + DoubleToString(g_hudBodyPct, 0) + "%", clrWhite, 8, false);
   SetHudLabel("VOL",   22, 112, "Vol    : " + DoubleToString(g_hudVolNow, 0) + (g_hudVolOk ? " [OK]" : " [NO]"),
               g_hudVolOk ? C'52,211,153' : C'248,113,113', 8, false);
   SetHudLabel("EMA",   22, 128, "EMA200 : " + DoubleToString(g_hudEma200, d) + (g_hudTrendOk ? " [OK]" : " [NO]"),
               g_hudTrendOk ? C'52,211,153' : C'248,113,113', 8, false);
   SetHudLabel("MACD",  22, 144, "MACD H : " + DoubleToString(g_hudMacdHist, 3) + " | RSI " + DoubleToString(g_hudRsi, 0),
               g_hudMacdOk ? C'52,211,153' : C'248,113,113', 8, false);
   SetHudLabel("SESS",  22, 160, "IST Ses: " + (g_hudSessionOpen ? "OPEN (06:30-22:00)" : "CLOSED"),
               g_hudSessionOpen ? C'52,211,153' : C'248,113,113', 8, false);

   int od; double oe, osl, otp; datetime oot;
   ulong tkt = FindOpenPosition(od, oe, osl, otp, oot);
   if(tkt != 0)
   {
      SetHudLabel("POS", 22, 178, (od == 1 ? "OPEN BUY  " : "OPEN SELL ") + DoubleToString(oe, d) +
                  " SL " + DoubleToString(osl, d) + (g_openBeDone ? " [BE]" : ""), C'56,189,248', 8, true);
   }
   else if(g_hold.active)
   {
      int leftS = MathMax(0, (int)(g_hold.expireAt - TimeCurrent()));
      SetHudLabel("POS", 22, 178, (g_hold.dir == 1 ? "HOLD BUY  " : "HOLD SELL ") +
                  DoubleToString(g_hold.refEntry, d) + " (" + IntegerToString(leftS) + "s)",
                  C'250,204,21', 8, true);
   }
   else if(g_pending.active)
   {
      SetHudLabel("POS", 22, 178, (g_pending.dir == 1 ? "PEND BUY  " : "PEND SELL ") +
                  DoubleToString(g_pending.pendingEntry, d) + " (" + IntegerToString(g_hudWaitBars) + "/" + IntegerToString(InpRetestMaxBars) + ")",
                  C'250,204,21', 8, true);
   }
   else
   {
      SetHudLabel("POS", 22, 178, "Pos    : NO OPEN TRADE", C'148,163,184', 8, false);
   }

   // --- 5000-Bar / 10-Day Historical Backtest Dashboard ---
   SetHudLabel("BT_HDR", 22, 198, "=== " + IntegerToString(InpHistDays) + "D BACKTEST (" + IntegerToString(g_btBarsUsed) + " BARS) ===",
               C'251,146,60', 8, true);
   SetHudLabel("BT_CNT", 22, 214, "Trades : " + IntegerToString(g_btTrades) +
               " | W:" + IntegerToString(g_btWins) + " L:" + IntegerToString(g_btLosses) + " BE:" + IntegerToString(g_btBe),
               clrWhite, 8, false);
   color wrClr = (g_btWinRate >= 55.0) ? C'52,211,153' : (g_btWinRate >= 45.0 ? C'250,204,21' : C'248,113,113');
   SetHudLabel("BT_WR",  22, 230, "Accur. : " + DoubleToString(g_btWinRate, 1) + "%  (TP:" + IntegerToString(g_btTp) +
               " SL:" + IntegerToString(g_btSl) + " E:" + IntegerToString(g_btEmaW + g_btEmaL) +
               " R:" + IntegerToString(g_btRsiW + g_btRsiL) + ")", wrClr, 8, true);
   string pSign = (g_btNetPnl >= 0 ? "+" : "");
   SetHudLabel("BT_PNL", 22, 246, IntegerToString(InpHistDays) + "D PnL : " + pSign + "$" + DoubleToString(g_btNetPnl, 2) +
               " | D:" + (g_btDayPnl >= 0 ? "+" : "") + DoubleToString(g_btDayPnl, 2),
               g_btNetPnl >= 0 ? C'52,211,153' : C'248,113,113', 8, true);
   SetHudLabel("BT_WM",  22, 262, "Wk/Mo  : W " + (g_btWeekPnl >= 0 ? "+" : "") + "$" + DoubleToString(g_btWeekPnl, 2) +
               " | M " + (g_btMonthPnl >= 0 ? "+" : "") + "$" + DoubleToString(g_btMonthPnl, 2),
               C'148,163,184', 8, false);

   string m1 = InpFillRelativeSLTP ? "Fill-Anchor ON" : "Fixed Sig SL";
   string m2 = (InpEntryLockMode == AMB_LOCK_RETEST_CANDLE) ? "Retest Lock" : "Signal Lock";
   string modeNote = m1 + " | " + m2 + " | Span " + DoubleToString(g_btDaysSpan, 1) + "d";
   SetHudLabel("MODE", 22, 280, modeNote, C'148,163,184', 7, false);
}

void ClearHud()
{
   ObjectsDeleteAll(0, HUD_PREFIX);
}

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   g_pending.active = false;
   g_hold.active    = false;
   g_lastBarTime = iTime(_Symbol, PERIOD_CURRENT, 0);
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePts);
   g_trade.SetTypeFillingBySymbol(_Symbol);

   Print("AMB_Pro_XAUUSD initialized on ", _Symbol, " ", EnumToString((ENUM_TIMEFRAMES)Period()),
         " | SL=$", InpSlManualUsd, " TP=$", InpTpManualUsd, " BE=$", InpBeTriggerUsd,
         " | Hold=", (InpUseHoldOrder ? IntegerToString(InpHoldMaxSeconds) + "s" : "OFF"),
         " | Backtest=", InpCalcBars, " bars / ", InpHistDays, "d");
   RunBacktestHistory();
   DrawHud();
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   ClearHud();
}

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
{
   // 0. Check prepared Hold Order (waits 2-5 min for price pullback to entry)
   CheckHoldOrder();

   // 1. Real-time tick BE trailing on open trade
   ManageOpenPositionTick();

   // 2. Evaluate signals & exits strictly on new closed candle
   datetime curBarTime = iTime(_Symbol, PERIOD_CURRENT, 0);
   if(curBarTime != 0 && curBarTime != g_lastBarTime)
   {
      g_lastBarTime = curBarTime;
      EvaluateClosedBar();
      RunBacktestHistory();
   }

   DrawHud();
}
//+------------------------------------------------------------------+
