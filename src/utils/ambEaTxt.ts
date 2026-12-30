import type { AmbiConfig } from '../types/trading';

function sanitizeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ');
}

function sanitizeMultilineAscii(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/[^\x20-\x7E\n]/g, ' ');
}

function escapeMqlString(val: string): string {
  return sanitizeAscii(val).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function hexToMqlColor(hex: string, fallback: string): string {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `C'${r},${g},${b}'`;
}

function mqlBool(v: boolean): string {
  return v ? 'true' : 'false';
}

function num(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '0';
  return Number.isInteger(v) ? String(v) : v.toFixed(digits).replace(/\.?0+$/, '');
}

function tfToMinutes(tfStr: string, fallback: number): number {
  const clean = (tfStr || '').trim().toUpperCase();
  if (!clean) return fallback;
  if (clean === 'D' || clean === '1D') return 1440;
  if (clean === 'W' || clean === '1W') return 10080;
  if (clean.endsWith('H')) {
    const h = Number(clean.slice(0, -1));
    return Number.isFinite(h) && h > 0 ? Math.round(h * 60) : fallback;
  }
  if (clean.endsWith('M')) {
    const m = Number(clean.slice(0, -1));
    return Number.isFinite(m) && m > 0 ? Math.round(m) : fallback;
  }
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

function minutesToMqlTf(mins: number): string {
  if (mins === 1) return 'PERIOD_M1';
  if (mins === 5) return 'PERIOD_M5';
  if (mins === 15) return 'PERIOD_M15';
  if (mins === 30) return 'PERIOD_M30';
  if (mins === 60) return 'PERIOD_H1';
  if (mins === 240) return 'PERIOD_H4';
  if (mins === 1440) return 'PERIOD_D1';
  if (mins === 10080) return 'PERIOD_W1';
  return 'PERIOD_M15';
}

function sigModeEnum(mode: AmbiConfig['sigMode']): string {
  if (mode === 'EASY') return 'SIG_EASY';
  if (mode === 'STRICT') return 'SIG_STRICT';
  return 'SIG_NORMAL';
}

function macdModeEnum(mode: AmbiConfig['macdMode']): string {
  if (mode === 'Line Cross') return 'MACD_LINE_CROSS';
  if (mode === 'Zero Line') return 'MACD_ZERO_LINE';
  return 'MACD_HISTOGRAM';
}

function srcEnum(src: AmbiConfig['srcx']): string {
  switch (src) {
    case 'open':
      return 'SRC_OPEN';
    case 'high':
      return 'SRC_HIGH';
    case 'low':
      return 'SRC_LOW';
    case 'hl2':
      return 'SRC_HL2';
    case 'hlc3':
      return 'SRC_HLC3';
    case 'close':
    default:
      return 'SRC_CLOSE';
  }
}

function maTypeEnum(t: AmbiConfig['matype']): string {
  return t === 'SMA' ? 'MA_SIMPLE' : 'MA_EXP';
}

function slMethodEnum(m: AmbiConfig['slMethod']): string {
  if (m === 'ATR') return 'SL_ATR';
  if (m === 'Signal Candle') return 'SL_SIGNAL_CANDLE';
  return 'SL_MANUAL_DIST';
}

function tpMethodEnum(m: AmbiConfig['tpMethod']): string {
  return m === 'RR Multiple' ? 'TP_RR_MULT' : 'TP_MANUAL_DIST';
}

function tzEnum(tz: string): string {
  if (tz.includes('IST') || tz.includes('Kolkata')) return 'TZ_IST';
  if (tz === 'UTC') return 'TZ_UTC';
  return 'TZ_EXCHANGE';
}

function tblPosEnum(pos: AmbiConfig['tblPosIn']): string {
  switch (pos) {
    case 'Top Right':
      return 'CORNER_RIGHT_UPPER';
    case 'Bottom Right':
      return 'CORNER_RIGHT_LOWER';
    case 'Bottom Left':
      return 'CORNER_LEFT_LOWER';
    case 'Middle Right':
      return 'CORNER_RIGHT_UPPER';
    case 'Top Left':
    default:
      return 'CORNER_LEFT_UPPER';
  }
}

/**
 * Generates a complete, single-file MQL5 Expert Advisor (AMB_M1_Zona_Pivot_EA.mq5)
 * containing the exact AMB indicator engine, chart visuals, dashboard, AND built-in
 * live auto-trade execution (CTrade, Trailing BE, RSI/EMA reversal exits, safety guards).
 */
export function buildAmbMql5EaSource(cfg: AmbiConfig, pairLabel = 'XAUUSD'): string {
  const tf1Min = tfToMinutes(cfg.mtfTf1, 1);
  const tf2Min = tfToMinutes(cfg.mtfTf2, 15);
  const tf3Min = tfToMinutes(cfg.mtfTf3, 30);

  const bullScobCol = hexToMqlColor(cfg.bullishScobColor, "C'0,255,0'");
  const bearScobCol = hexToMqlColor(cfg.bearishScobColor, "C'189,16,224'");
  const demandCol = hexToMqlColor(cfg.demandColor, "C'0,188,212'");
  const supplyCol = hexToMqlColor(cfg.supplyColor, "C'178,40,51'");
  const resCol = hexToMqlColor(cfg.resColor, "C'239,68,68'");
  const supCol = hexToMqlColor(cfg.supColor, "C'59,130,246'");

  const safePair = sanitizeAscii(pairLabel);
  const code = `//+------------------------------------------------------------------+
//|                                       AMB_M1_Zona_Pivot_EA.mq5   |
//|   ALL-IN-ONE AMB V2.5 Indicator + Built-In Auto-Trade EA         |
//|   Built from saved parameters for: ${safePair.padEnd(28)}  |
//|   IMPORTANT: Save in MQL5\\Experts\\ (NOT Indicators!), press F7,  |
//|   enable Algo Trading in MT5, and attach to your chart TF.       |
//+------------------------------------------------------------------+
#property copyright "Ark Algo"
#property version   "2.51"
#property strict

#include <Trade\\Trade.mqh>

//--- Enums
enum ENUM_AMB_SIG_MODE    { SIG_EASY = 0, SIG_NORMAL = 1, SIG_STRICT = 2 };
enum ENUM_AMB_MACD_MODE   { MACD_HISTOGRAM = 0, MACD_LINE_CROSS = 1, MACD_ZERO_LINE = 2 };
enum ENUM_AMB_SRC         { SRC_CLOSE = 0, SRC_OPEN = 1, SRC_HIGH = 2, SRC_LOW = 3, SRC_HL2 = 4, SRC_HLC3 = 5 };
enum ENUM_AMB_MA_TYPE     { MA_EXP = 0, MA_SIMPLE = 1 };
enum ENUM_AMB_SL_METHOD   { SL_MANUAL_DIST = 0, SL_ATR = 1, SL_SIGNAL_CANDLE = 2 };
enum ENUM_AMB_TP_METHOD   { TP_MANUAL_DIST = 0, TP_RR_MULT = 1 };
enum ENUM_AMB_TRIGGER     { TRIG_WICK = 0, TRIG_CLOSE = 1 };
enum ENUM_AMB_ENTRY_LOCK  { LOCK_SIGNAL_CANDLE = 0, LOCK_RETEST_CANDLE = 1 };
enum ENUM_AMB_TZ          { TZ_IST = 0, TZ_UTC = 1, TZ_EXCHANGE = 2 };

//--- Built-In Auto-Trade EA Settings
input group "=== AUTO-TRADE EA SETTINGS ==="
input bool   InpEnableAutoTrade   = true;           // Master Auto-Trade ON/OFF
input double InpLotSize           = 0.01;           // Live trade lot size
input long   InpMagicNumber       = 20261227;       // Unique EA magic number
input int    InpMaxSpreadPoints   = 80;             // Max spread in points (0 = OFF)
input int    InpSlippagePoints    = 30;             // Max slippage deviation in points
input bool   InpUseLimitOrders    = true;           // Place Buy/Sell Limit at exact Signal Candle price
input double InpInstantDiffUsd    = 0.50;           // Fill instantly if live price gap <= this ($)
input int    InpLimitExpiryMin    = 5;              // Auto-cancel pending limit/bounce after N minutes (0 = OFF)
input bool   InpUseFast1mBounce   = true;           // Mode 3: 1m confirm + $0.30 bounce (blocks wick traps)
input double InpBounceUsd         = 0.30;           // Required bounce from touch before entry ($)
input ENUM_TIMEFRAMES InpFastConfirmTf = PERIOD_M1; // Fast confirmation timeframe for Mode 3
input bool   InpSingleTradePerSym = true;           // Block 2nd open trade on same symbol
input bool   InpFillRelativeSLTP  = true;           // Anchor SL/TP distance to live fill price
input string InpOrderComment      = "AMB EA V2.5";  // MT5 trade comment
input int    InpHistoryBars       = 3500;           // Minimum bars loaded (auto-expands for 10+ days)

//--- Saved Inputs: History & Performance
input group "=== HISTORY & SCOB BOXES ==="
input bool   InpUseHistLimit      = true;           // Enforce history window (10 days default)
input int    InpHistDays          = ${Math.max(10, Math.round(cfg.histDays))}; // Dashboard & signal history window (days)
input bool   InpShowPressure      = ${mqlBool(cfg.showPressure)};
input ENUM_AMB_TRIGGER InpMitStyle = ${cfg.mitigationStyle === 'Close' ? 'TRIG_CLOSE' : 'TRIG_WICK'};
input int    InpShowLastScob      = ${Math.max(1, Math.round(cfg.showLast))};
input bool   InpVolFilterScob     = ${mqlBool(cfg.volatilityFilter)};
input color  InpBullScobColor     = ${bullScobCol};
input color  InpBearScobColor     = ${bearScobCol};

//--- Saved Inputs: Special Color MA
input group "=== COLOR MA & TREND FILTER ==="
input bool   InpShowColorMa       = ${mqlBool(cfg.showColorMa)};
input int    InpColorMaLen        = ${Math.max(1, Math.round(cfg.lengthx))};
input double InpColorMaAngle      = ${num(cfg.angleX, 2)};
input ENUM_AMB_SRC InpColorMaSrc  = ${srcEnum(cfg.srcx)};
input ENUM_AMB_MA_TYPE InpMaType  = ${maTypeEnum(cfg.matype)};
input int    InpAngleLookback     = ${Math.max(1, Math.round(cfg.lookbackw))};
input int    InpAngleAtrLen       = ${Math.max(1, Math.round(cfg.atrPeriodx))};
input bool   InpEnableBuySell     = ${mqlBool(cfg.nbuysell)};
input bool   InpShowTrendFollower = ${mqlBool(cfg.trendFollower)};

//--- Saved Inputs: Session Filter
input group "=== SESSION FILTER ==="
input bool   InpUseSession        = ${mqlBool(cfg.useSession)};
input string InpSessionStr        = "${escapeMqlString(cfg.sessionStr)}";
input ENUM_AMB_TZ InpSessTz       = ${tzEnum(cfg.sessTz)};
input int    InpFallbackSrvUtcMin = 120; // Fallback broker UTC offset (min) if market closed

//--- Saved Inputs: Supply & Demand (MAIN OB)
input group "=== MAIN OB & CHART S/R ==="
input bool   InpShowSrZones       = ${mqlBool(cfg.showsr)};
input int    InpSwingLength       = ${Math.max(2, Math.round(cfg.swingLength))};
input int    InpBoxWidth          = ${Math.max(1, Math.round(cfg.boxWidth))};
input color  InpDemandColor       = ${demandCol};
input color  InpSupplyColor       = ${supplyCol};

//--- Saved Inputs: Volume Pressure Engine (v12)
input group "=== VOLUME PRESSURE ENGINE ==="
input bool   InpUseVPSignal       = ${mqlBool(cfg.useVPSignal)};
input ENUM_AMB_SIG_MODE InpSigMode = ${sigModeEnum(cfg.sigMode)};
input bool   InpUseVolumeFilter   = ${mqlBool(cfg.useVolumeFilter)};
input bool   InpUseMaxVol         = ${mqlBool(cfg.useMaxVol)};
input bool   InpUseCustomVol      = ${mqlBool(cfg.useCustomVol)};
input double InpCustomMinVol      = ${num(cfg.customMinVol, 2)};
input double InpCustomMaxVol      = ${num(cfg.customMaxVol, 2)};
input int    InpVolLookback       = ${Math.max(1, Math.round(cfg.volLookback))};
input double InpMaxVolMult        = ${num(cfg.maxVolMult, 2)};
input bool   InpUseTrendFilter    = ${mqlBool(cfg.useTrendFilter)};

//--- Saved Inputs: Retest, Rejection, Entry Lock & Stale Filter
input group "=== RETEST & STALE FILTER ==="
input bool   InpUseRetest         = ${mqlBool(cfg.useRetest)};
input int    InpRetestMaxBars     = ${Math.max(1, Math.round(cfg.retestMaxBars))};
input bool   InpUseZoneRetest     = ${mqlBool(cfg.useZoneRetest)};
input double InpRetestZoneMaxAtr  = ${num(cfg.retestZoneMaxAtr, 2)};
input bool   InpUseRetestReject   = ${mqlBool(cfg.useRetestReject)};
input ENUM_AMB_ENTRY_LOCK InpEntryLock = ${cfg.entryLockMode === 'Retest Candle' ? 'LOCK_RETEST_CANDLE' : 'LOCK_SIGNAL_CANDLE'};
input bool   InpUseStaleFilter    = ${mqlBool(cfg.useStaleFilter)};
input double InpStaleMaxPct       = ${num(cfg.staleMaxPct, 2)};
input bool   InpShowRetestBox     = true; // Show orange RETEST WAIT callout box on chart

//--- Saved Inputs: MTF S&R Retest & Pivot Lines
input group "=== MTF S/R & PIVOT LINES ==="
input bool   InpUseMtfRetest      = ${mqlBool(cfg.useMtfRetest)};
input ENUM_TIMEFRAMES InpMtfTf1   = ${minutesToMqlTf(tf1Min)};
input ENUM_TIMEFRAMES InpMtfTf2   = ${minutesToMqlTf(tf2Min)};
input ENUM_TIMEFRAMES InpMtfTf3   = ${minutesToMqlTf(tf3Min)};
input int    InpMtfSwingLen       = ${Math.max(2, Math.round(cfg.mtfSwingLen))};
input double InpMtfTouchTolAtr    = ${num(cfg.mtfTouchTolAtr, 2)};
input bool   InpShowPivotLines    = ${mqlBool(cfg.showPivotLines)};
input int    InpPivotLineWidth    = ${Math.max(1, Math.round(cfg.pivotLnWidth))};
input bool   InpShowChartSrLines  = ${mqlBool(cfg.showSrLines)};
input color  InpResColor          = ${resCol};
input color  InpSupColor          = ${supCol};
input int    InpSrWidth           = ${Math.max(1, Math.round(cfg.srWidth))};

//--- Saved Inputs: MACD Filter (v2.3)
input group "=== MACD FILTER ==="
input bool   InpUseMacdFilter     = ${mqlBool(cfg.useMacdFilter)};
input ENUM_AMB_MACD_MODE InpMacdMode = ${macdModeEnum(cfg.macdMode)};
input int    InpMacdFast          = ${Math.max(1, Math.round(cfg.macdFast))};
input int    InpMacdSlow          = ${Math.max(2, Math.round(cfg.macdSlow))};
input int    InpMacdSig           = ${Math.max(1, Math.round(cfg.macdSig))};
input bool   InpUseMacdRetest     = ${mqlBool(cfg.useMacdRetest)};

//--- Saved Inputs: SL / TP Settings
input group "=== SL / TP & EXIT RULES ==="
input ENUM_AMB_SL_METHOD InpSlMethod = ${slMethodEnum(cfg.slMethod)};
input double InpSlManualUsd       = ${num(cfg.slManual, 2)};
input int    InpSlAtrLen          = ${Math.max(1, Math.round(cfg.slAtrLen))};
input double InpSlAtrMult         = ${num(cfg.slAtrMult, 2)};
input ENUM_AMB_TP_METHOD InpTpMethod = ${tpMethodEnum(cfg.tpMethod)};
input double InpTpRr              = ${num(cfg.tpRr, 2)};
input double InpTpManualUsd       = ${num(cfg.tpManual, 2)};
input ENUM_AMB_TRIGGER InpSlTrig  = ${cfg.slTrigger === 'Close' ? 'TRIG_CLOSE' : 'TRIG_WICK'};
input bool   InpShowHitLines      = ${mqlBool(cfg.showHitLines)};
input bool   InpUseSlBuffer       = ${mqlBool(cfg.useSlBuffer)};
input int    InpSlBufferLen       = ${Math.max(1, Math.round(cfg.slBufferLen))};
input double InpSlBufferMult      = ${num(cfg.slBufferMult, 2)};

//--- Saved Inputs: EMA 3/5 Exit & RSI Exit & Trailing BE
input bool   InpUseEmaExit        = ${mqlBool(cfg.useEmaExit)};
input bool   InpUseRsiExit        = ${mqlBool(cfg.useRsiExit)};
input int    InpRsiLen            = ${Math.max(2, Math.round(cfg.rsiLen))};
input double InpRsiOB             = ${num(cfg.rsiOB, 2)};
input double InpRsiOS             = ${num(cfg.rsiOS, 2)};
input int    InpRevExitConfirm    = ${Math.max(1, Math.round(cfg.revExitConfirm))};
input int    InpRevExitMinBars    = ${Math.max(0, Math.round(cfg.revExitMinBars))};
input bool   InpUseBreakEven      = ${mqlBool(cfg.useBreakEven)};
input double InpBeTriggerUsd      = ${num(cfg.beTriggerUsd, 2)};
input double InpBeTrailUsd        = ${num(cfg.beTrailUsd, 2)};

//--- Saved Inputs: Stats, Dashboard & Alerts
input group "=== DISPLAY & ALERTS ==="
input bool   InpUseDailyReset     = ${mqlBool(cfg.useDailyReset)};
input ENUM_AMB_TZ InpResetTz      = ${tzEnum(cfg.resetTimezone)};
input bool   InpUseDollarPnl      = ${mqlBool(cfg.useDollarPnl)};
input double InpDollarPer1        = ${num(cfg.dollarPer1, 2)};
input double InpRefLotSize        = 0.01;           // Reference lot for USD distance rules
input bool   InpShowDashboard     = true;
input ENUM_BASE_CORNER InpTblCorner = ${tblPosEnum(cfg.tblPosIn)};
input int    InpTblFontSize       = ${cfg.tblTxtSz === 'Tiny' ? 8 : 9};
input bool   InpShowTdSeq         = ${mqlBool(cfg.showTdSequential)};
input bool   InpEnableAlerts      = true;
input bool   InpEnablePush        = false;

//--- Structures
struct SBox
{
   bool     active;
   bool     isBull;
   double   top;
   double   bottom;
   int      startIdx;
   datetime tStart;
   datetime tEnd;
};

struct SMtfPivot
{
   datetime confirmTime;
   double   price;
   bool     isSupport;
};

struct STrade
{
   int      dir;       // 1 = BUY, -1 = SELL
   double   entry;
   double   sl;
   double   initialSl;
   double   tp;
   double   bestPx;
   int      entryBar;
   datetime entryTime;
   bool     done;
   bool     beDone;
};

//--- Globals
CTrade   g_trade;
string   g_prefix         = "AMB_EA_";
datetime g_lastBarTime    = 0;
datetime g_lastTradeBar   = 0;
datetime g_lastLimitBar   = 0;
datetime g_lastAlertBar   = 0;
bool     g_firstRunDone   = false;
double   g_liveBestPx     = 0.0;
ulong    g_liveBestTicket = 0;
bool     g_rtActive       = false;
datetime g_rtAnchorTime   = 0;
double   g_rtAnchorPrice  = 0.0;
int      g_rtDir          = 0;
string   g_rtTitle        = "";
string   g_rtSub          = "";
bool     g_bncActive      = false;
int      g_bncDir         = 0;
double   g_bncEntry       = 0.0;
double   g_bncLevel       = 0.0;
double   g_bncSl          = 0.0;
double   g_bncTp          = 0.0;
datetime g_bncSigBarTime  = 0;
datetime g_bncArmedAt     = 0;
bool     g_bncTouched     = false;
double   g_bncTouchExtreme = 0.0;

int OnInit()
{
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(_Symbol);
   g_lastBarTime = 0;
   g_lastLimitBar = 0;
   g_firstRunDone = false;
   g_liveBestTicket = 0;
   g_liveBestPx = 0.0;
   g_bncActive = false;
   g_bncTouched = false;
   g_bncTouchExtreme = 0.0;
   Print("AMB V2.5 All-in-One EA initialized on ", _Symbol, " | AutoTrade=",
         (InpEnableAutoTrade ? "ON" : "OFF"), " | Lot=", DoubleToString(InpLotSize, 2));
   RunAmbEngine(false);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   ObjectsDeleteAll(0, g_prefix);
   ChartRedraw(0);
}

void OnTick()
{
   // 1. Live tick-level Trailing BE, Limit Expiry & 1m Fast Bounce Confirm
   ManageLiveBeOnTick();
   CheckLimitOrderExpiryOnTick();
   CheckFast1mBounceOnTick();

   // 2. Heavy indicator + signal + bar-close exit scan only on new candle
   datetime curBar = iTime(_Symbol, _Period, 0);
   if(curBar > 0 && curBar != g_lastBarTime)
   {
      bool allowLiveTrade = g_firstRunDone;
      g_lastBarTime = curBar;
      g_firstRunDone = true;
      RunAmbEngine(allowLiveTrade);
   }
}

void OnChartEvent(const int id, const long &lparam, const double &dparam, const string &sparam)
{
   if(id == CHARTEVENT_CHART_CHANGE)
      UpdateRetestCalloutPos();
}

double GetMinFloor()
{
   double p = _Point;
   if(p <= 0.0) p = 0.01;
   return MathMax(p, 1e-6);
}

double GetUsdPerPriceMove()
{
   double tv = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double ts = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double mult = (InpDollarPer1 > 0.0) ? InpDollarPer1 : 1.0;
   if(tv > 0.0 && ts > 0.0)
      return (tv / ts) * InpRefLotSize * mult;
   double cs = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_CONTRACT_SIZE);
   if(cs > 0.0) return cs * InpRefLotSize * mult;
   return 1.0 * mult;
}

double UsdToPriceDist(double usdTarget)
{
   double perUnit = GetUsdPerPriceMove();
   if(perUnit <= 0.0) return usdTarget;
   return usdTarget / perUnit;
}

double NormalizeLot(double rawLot)
{
   double minLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double stepLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(stepLot <= 0.0) stepLot = 0.01;
   if(minLot  <= 0.0) minLot  = stepLot;
   if(maxLot  <= 0.0) maxLot  = 100.0;
   double clamped = MathMax(minLot, MathMin(maxLot, rawLot));
   double steps   = MathFloor((clamped + 1e-9) / stepLot);
   double out     = steps * stepLot;
   if(out < minLot) out = minLot;
   int digits = (stepLot < 0.01) ? 3 : ((stepLot < 0.1) ? 2 : ((stepLot < 1.0) ? 1 : 0));
   return NormalizeDouble(out, digits);
}

int CountOpenEaPositions()
{
   int cnt = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
         cnt++;
   }
   return cnt;
}

int CountEaPendingOrders()
{
   int cnt = 0;
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong ticket = OrderGetTicket(i);
      if(ticket == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) == _Symbol &&
         OrderGetInteger(ORDER_MAGIC) == InpMagicNumber)
         cnt++;
   }
   return cnt;
}

void CancelAllEaPendingOrders(string reasonTag)
{
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong ticket = OrderGetTicket(i);
      if(ticket == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) != _Symbol ||
         OrderGetInteger(ORDER_MAGIC) != InpMagicNumber)
         continue;
      if(g_trade.OrderDelete(ticket))
         Print("AMB EA: Deleted pending limit order #", ticket, " (", reasonTag, ")");
      else
         Print("AMB EA: Failed to delete limit order #", ticket, " rc=", g_trade.ResultRetcode());
   }
}

void CheckLimitOrderExpiryOnTick()
{
   if(!InpUseLimitOrders || InpLimitExpiryMin <= 0) return;
   datetime nowSrv = TimeCurrent();
   int maxSec = InpLimitExpiryMin * 60;
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong ticket = OrderGetTicket(i);
      if(ticket == 0) continue;
      if(OrderGetString(ORDER_SYMBOL) != _Symbol ||
         OrderGetInteger(ORDER_MAGIC) != InpMagicNumber)
         continue;
      long oType = OrderGetInteger(ORDER_TYPE);
      if(oType != ORDER_TYPE_BUY_LIMIT && oType != ORDER_TYPE_SELL_LIMIT)
         continue;
      datetime setupTime = (datetime)OrderGetInteger(ORDER_TIME_SETUP);
      if(setupTime > 0 && (nowSrv - setupTime) >= maxSec)
      {
         if(g_trade.OrderDelete(ticket))
            Print("AMB EA: Auto-cancelled limit order #", ticket,
                  " - price did not arrive within ", InpLimitExpiryMin, " min.");
         else
            Print("AMB EA: Failed auto-cancel limit #", ticket, " rc=", g_trade.ResultRetcode());
      }
   }
}

void DisarmFast1mBounce(string reasonTag)
{
   if(!g_bncActive) return;
   Print("AMB EA: 1m bounce disarmed (", reasonTag, ")");
   g_bncActive = false;
   g_bncTouched = false;
   g_bncTouchExtreme = 0.0;
}

void ArmFast1mBounce(int dir, double entryPx, double retestLvl, double slPx, double tpPx, datetime sigBarTime)
{
   if(!InpEnableAutoTrade || !InpUseFast1mBounce) return;
   if(sigBarTime <= g_lastTradeBar || sigBarTime <= g_lastLimitBar) return;
   if(InpSingleTradePerSym && (CountOpenEaPositions() > 0 || CountEaPendingOrders() > 0))
   {
      Print("AMB EA: Skipped 1m bounce arm - position/order already exists on ", _Symbol);
      return;
   }
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0.0 || bid <= 0.0) return;

   g_lastLimitBar    = sigBarTime;
   g_bncActive       = true;
   g_bncDir          = dir;
   g_bncEntry        = NormalizeDouble(entryPx, _Digits);
   g_bncLevel        = NormalizeDouble(retestLvl, _Digits);
   g_bncSl           = NormalizeDouble(slPx, _Digits);
   g_bncTp           = NormalizeDouble(tpPx, _Digits);
   g_bncSigBarTime   = sigBarTime;
   g_bncArmedAt      = TimeCurrent();
   g_bncTouched      = false;
   g_bncTouchExtreme = 0.0;

   // If live price is already at/better or inside InpInstantDiffUsd, start tracking bounce immediately
   double instantDist = (InpInstantDiffUsd > 0.0) ? UsdToPriceDist(InpInstantDiffUsd) : 0.0;
   double gapNow = (dir == 1) ? (ask - g_bncEntry) : (g_bncEntry - bid);
   if(gapNow <= instantDist)
   {
      g_bncTouched = true;
      g_bncTouchExtreme = (dir == 1) ? ask : bid;
   }
   Print("AMB EA: 1m BOUNCE ARMED ", (dir == 1 ? "BUY" : "SELL"),
         " @ ", DoubleToString(g_bncEntry, _Digits),
         " | lvl=", DoubleToString(g_bncLevel, _Digits),
         " | bounce=$", DoubleToString(InpBounceUsd, 2),
         " | touched=", (g_bncTouched ? "YES" : "NO"));
}

void CheckFast1mBounceOnTick()
{
   if(!g_bncActive || !InpUseFast1mBounce || !InpEnableAutoTrade) return;
   if(g_bncSigBarTime <= g_lastTradeBar)
   {
      DisarmFast1mBounce("ALREADY TRADED");
      return;
   }
   if(InpSingleTradePerSym && CountOpenEaPositions() > 0)
   {
      DisarmFast1mBounce("POSITION ALREADY OPEN");
      return;
   }
   datetime nowSrv = TimeCurrent();
   if(InpLimitExpiryMin > 0 && g_bncArmedAt > 0 && (nowSrv - g_bncArmedAt) >= InpLimitExpiryMin * 60)
   {
      DisarmFast1mBounce("EXPIRED " + IntegerToString(InpLimitExpiryMin) + " MIN");
      return;
   }

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0.0 || bid <= 0.0) return;

   // Cancel immediately if SL broken
   if((g_bncDir == 1 && bid <= g_bncSl) || (g_bncDir == -1 && ask >= g_bncSl))
   {
      DisarmFast1mBounce("SL BROKEN");
      return;
   }

   datetime t0 = iTime(_Symbol, InpFastConfirmTf, 0);
   double low0  = (t0 >= g_bncSigBarTime) ? iLow(_Symbol, InpFastConfirmTf, 0)  : 0.0;
   double high0 = (t0 >= g_bncSigBarTime) ? iHigh(_Symbol, InpFastConfirmTf, 0) : 0.0;

   // Step 1: Detect pullback touch into signal entry or retest candle extreme
   if(!g_bncTouched)
   {
      bool hitBuy  = (g_bncDir == 1)  && (ask <= g_bncEntry || (low0 > 0.0 && (low0 <= g_bncEntry || low0 <= g_bncLevel)));
      bool hitSell = (g_bncDir == -1) && (bid >= g_bncEntry || (high0 > 0.0 && (high0 >= g_bncEntry || high0 >= g_bncLevel)));
      if(hitBuy || hitSell)
      {
         g_bncTouched = true;
         g_bncTouchExtreme = (g_bncDir == 1) ? ask : bid;
         Print("AMB EA: 1m RETEST TOUCHED @ ", DoubleToString(g_bncTouchExtreme, _Digits),
               " - waiting $", DoubleToString(InpBounceUsd, 2), " bounce + 1m confirm");
      }
      return;
   }

   // Track deepest touch extreme before bounce completes
   if(g_bncDir == 1 && ask < g_bncTouchExtreme) g_bncTouchExtreme = ask;
   if(g_bncDir == -1 && bid > g_bncTouchExtreme) g_bncTouchExtreme = bid;

   // Step 2: Require $0.30 bounce from touch extreme + 1m directional confirm candle
   double bounceDist = (InpBounceUsd > 0.0) ? UsdToPriceDist(InpBounceUsd) : 0.0;
   bool bounced = (g_bncDir == 1)
      ? ((ask - g_bncTouchExtreme) >= bounceDist)
      : ((g_bncTouchExtreme - bid) >= bounceDist);
   if(!bounced) return;

   double o0 = iOpen(_Symbol, InpFastConfirmTf, 0);
   double c0 = iClose(_Symbol, InpFastConfirmTf, 0);
   double o1 = iOpen(_Symbol, InpFastConfirmTf, 1);
   double c1 = iClose(_Symbol, InpFastConfirmTf, 1);
   bool m1Ok = false;
   if(g_bncDir == 1)
      m1Ok = ((c0 > 0.0 && o0 > 0.0 && c0 > o0) || (c1 > 0.0 && o1 > 0.0 && c1 > o1));
   else
      m1Ok = ((c0 > 0.0 && o0 > 0.0 && c0 < o0) || (c1 > 0.0 && o1 > 0.0 && c1 < o1));
   if(!m1Ok) return;

   int fDir = g_bncDir;
   double fEntry = g_bncEntry, fSl = g_bncSl, fTp = g_bncTp;
   datetime fSigTime = g_bncSigBarTime;
   g_bncActive = false;
   g_bncTouched = false;
   Print("AMB EA: 1m BOUNCE CONFIRMED! Firing ", (fDir == 1 ? "BUY" : "SELL"),
         " from extreme ", DoubleToString(g_bncTouchExtreme, _Digits));
   OpenEaTrade(fDir, fEntry, fSl, fTp, fSigTime);
}

void PlaceEaLimitOrder(int dir, double refEntry, double refSl, double refTp, datetime barTime)
{
   if(!InpEnableAutoTrade || !InpUseLimitOrders) return;
   if(barTime <= g_lastLimitBar) return;
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))
   {
      Print("AMB EA: AutoTrading disabled in MT5 terminal! Enable Algo Trading button.");
      return;
   }
   if(InpSingleTradePerSym && (CountOpenEaPositions() > 0 || CountEaPendingOrders() > 0))
   {
      Print("AMB EA: Skipped limit order - position/pending already exists on ", _Symbol);
      return;
   }

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0.0 || bid <= 0.0) return;

   double spreadPts = (ask - bid) / _Point;
   if(InpMaxSpreadPoints > 0 && spreadPts > InpMaxSpreadPoints)
   {
      Print("AMB EA: Skipped limit order - spread ", DoubleToString(spreadPts, 1), " > max ", InpMaxSpreadPoints);
      return;
   }

   long stopsPts = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minStopDist = (stopsPts > 0) ? (stopsPts + 2) * _Point : 5 * _Point;
   double entry = NormalizeDouble(refEntry, _Digits);
   double slDist = MathAbs(refEntry - refSl);
   double tpDist = MathAbs(refTp - refEntry);
   double lots = NormalizeLot(InpLotSize);

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(_Symbol);

   double instantDist  = (InpInstantDiffUsd > 0.0) ? UsdToPriceDist(InpInstantDiffUsd) : 0.0;
   double gapFromEntry = (dir == 1) ? (ask - entry) : (entry - bid);
   double waitThresh   = MathMax(instantDist, minStopDist);
   bool   usePending   = (gapFromEntry > waitThresh);
   double fillRef      = usePending ? entry : ((dir == 1) ? ask : bid);
   double sl = refSl;
   double tp = refTp;
   if(!usePending && InpFillRelativeSLTP)
   {
      sl = (dir == 1) ? (fillRef - slDist) : (fillRef + slDist);
      tp = (dir == 1) ? (fillRef + tpDist) : (fillRef - tpDist);
   }
   if(dir == 1)
   {
      if(fillRef - sl < minStopDist) sl = fillRef - minStopDist;
      if(tp - fillRef < minStopDist) tp = fillRef + minStopDist;
   }
   else
   {
      if(sl - fillRef < minStopDist) sl = fillRef + minStopDist;
      if(fillRef - tp < minStopDist) tp = fillRef - minStopDist;
   }
   sl = NormalizeDouble(sl, _Digits);
   tp = NormalizeDouble(tp, _Digits);
   double brokerSl = (InpSlTrig == TRIG_WICK) ? sl : 0.0;

   bool ok = false;
   if(usePending)
   {
      ok = (dir == 1)
         ? g_trade.BuyLimit(lots, entry, _Symbol, brokerSl, tp, ORDER_TIME_GTC, 0, InpOrderComment)
         : g_trade.SellLimit(lots, entry, _Symbol, brokerSl, tp, ORDER_TIME_GTC, 0, InpOrderComment);
   }
   else
   {
      ok = (dir == 1)
         ? g_trade.Buy(lots, _Symbol, ask, brokerSl, tp, InpOrderComment)
         : g_trade.Sell(lots, _Symbol, bid, brokerSl, tp, InpOrderComment);
   }

   if(ok)
   {
      g_lastLimitBar = barTime;
      g_lastTradeBar = barTime;
      g_liveBestTicket = 0;
      g_liveBestPx = fillRef;
      string kind = usePending ? (dir == 1 ? "BUY LIMIT PLACED " : "SELL LIMIT PLACED ")
                               : (dir == 1 ? "BUY INSTANT (<=" + DoubleToString(InpInstantDiffUsd, 2) + "$) "
                                           : "SELL INSTANT (<=" + DoubleToString(InpInstantDiffUsd, 2) + "$) ");
      EmitAlert(kind + DoubleToString(lots, 2) +
                " @ " + DoubleToString(fillRef, _Digits) +
                " SL " + DoubleToString(sl, _Digits) +
                " TP " + DoubleToString(tp, _Digits), barTime);
   }
   else
   {
      Print("AMB EA: Limit order failed rc=", g_trade.ResultRetcode(), " ", g_trade.ResultRetcodeDescription());
   }
}

void EmitAlert(string msg, datetime barTime)
{
   if(barTime <= g_lastAlertBar) return;
   g_lastAlertBar = barTime;
   Print("AMB EA ", _Symbol, ": ", msg);
   if(InpEnableAlerts) Alert("AMB EA ", _Symbol, ": ", msg);
   if(InpEnablePush)   SendNotification("AMB EA " + _Symbol + ": " + msg);
}

void OpenEaTrade(int dir, double refEntry, double refSl, double refTp, datetime barTime)
{
   if(!InpEnableAutoTrade) return;
   if(barTime <= g_lastTradeBar) return;
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))
   {
      Print("AMB EA: AutoTrading disabled in MT5 terminal! Enable Algo Trading button.");
      return;
   }
   if(InpSingleTradePerSym && CountOpenEaPositions() > 0)
   {
      Print("AMB EA: Skipped signal - open position already exists on ", _Symbol);
      return;
   }

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0.0 || bid <= 0.0) return;

   double spreadPts = (ask - bid) / _Point;
   if(InpMaxSpreadPoints > 0 && spreadPts > InpMaxSpreadPoints)
   {
      Print("AMB EA: Skipped signal - spread ", DoubleToString(spreadPts, 1), " > max ", InpMaxSpreadPoints);
      return;
   }

   double fillPx = (dir == 1) ? ask : bid;
   double sl = refSl;
   double tp = refTp;
   if(InpFillRelativeSLTP)
   {
      double slDist = MathAbs(refEntry - refSl);
      double tpDist = MathAbs(refTp - refEntry);
      sl = (dir == 1) ? (fillPx - slDist) : (fillPx + slDist);
      tp = (dir == 1) ? (fillPx + tpDist) : (fillPx - tpDist);
   }

   long stopsPts = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minStopDist = (stopsPts > 0) ? (stopsPts + 2) * _Point : 5 * _Point;
   if(dir == 1)
   {
      if(fillPx - sl < minStopDist) sl = fillPx - minStopDist;
      if(tp - fillPx < minStopDist) tp = fillPx + minStopDist;
   }
   else
   {
      if(sl - fillPx < minStopDist) sl = fillPx + minStopDist;
      if(fillPx - tp < minStopDist) tp = fillPx - minStopDist;
   }
   sl = NormalizeDouble(sl, _Digits);
   tp = NormalizeDouble(tp, _Digits);
   double brokerSl = (InpSlTrig == TRIG_WICK) ? sl : 0.0;
   double lots = NormalizeLot(InpLotSize);

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(_Symbol);

   bool ok = (dir == 1)
      ? g_trade.Buy(lots, _Symbol, ask, brokerSl, tp, InpOrderComment)
      : g_trade.Sell(lots, _Symbol, bid, brokerSl, tp, InpOrderComment);

   if(ok)
   {
      g_lastTradeBar = barTime;
      g_liveBestTicket = 0;
      g_liveBestPx = fillPx;
      EmitAlert((dir == 1 ? "BUY OPENED " : "SELL OPENED ") + DoubleToString(lots, 2) +
                " @ " + DoubleToString(fillPx, _Digits) +
                " SL " + DoubleToString(sl, _Digits) +
                " TP " + DoubleToString(tp, _Digits), barTime);
   }
   else
   {
      Print("AMB EA: OrderSend failed rc=", g_trade.ResultRetcode(), " ", g_trade.ResultRetcodeDescription());
   }
}

void ManageLiveBeOnTick()
{
   if(!InpEnableAutoTrade || !InpUseBreakEven) return;
   double beTrigDist  = UsdToPriceDist(InpBeTriggerUsd);
   double beTrailDist = UsdToPriceDist(InpBeTrailUsd);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   if(bid <= 0.0 || ask <= 0.0) return;

   long stopsPts = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   double minStopDist = (stopsPts > 0) ? (stopsPts + 2) * _Point : 5 * _Point;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol ||
         PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      long pType = PositionGetInteger(POSITION_TYPE);
      double openPx = PositionGetDouble(POSITION_PRICE_OPEN);
      double curSl  = PositionGetDouble(POSITION_SL);
      double curTp  = PositionGetDouble(POSITION_TP);
      int dir = (pType == POSITION_TYPE_BUY) ? 1 : -1;
      double curPx = (dir == 1) ? bid : ask;

      if(g_liveBestTicket != ticket)
      {
         g_liveBestTicket = ticket;
         g_liveBestPx = curPx;
      }
      g_liveBestPx = (dir == 1) ? MathMax(g_liveBestPx, curPx) : MathMin(g_liveBestPx, curPx);

      double profitDist = (dir == 1) ? (g_liveBestPx - openPx) : (openPx - g_liveBestPx);
      if(profitDist < beTrigDist) continue;

      double trailSl = (dir == 1) ? (g_liveBestPx - beTrailDist) : (g_liveBestPx + beTrailDist);
      double newSl   = (dir == 1) ? MathMax(trailSl, openPx) : MathMin(trailSl, openPx);
      newSl = NormalizeDouble(newSl, _Digits);

      bool improves = (dir == 1)
         ? ((curSl == 0.0 || newSl > curSl + _Point) && (bid - newSl >= minStopDist))
         : ((curSl == 0.0 || newSl < curSl - _Point) && (newSl - ask >= minStopDist));
      if(improves)
      {
         if(g_trade.PositionModify(ticket, newSl, curTp))
            Print("AMB EA: Trailing BE updated #", ticket, " SL -> ", DoubleToString(newSl, _Digits));
      }
   }
}

void ManageLiveBarCloseExits(const datetime &time[], const double &close[], int n,
                             const double &rsiExit[], const int &emaDnStreak[],
                             const int &emaUpStreak[])
{
   if(!InpEnableAutoTrade || n < 3) return;
   int idx = n - 2; // Just-closed confirmed bar
   int barSec = PeriodSeconds(_Period);
   if(barSec <= 0) barSec = 300;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol ||
         PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      long pType = PositionGetInteger(POSITION_TYPE);
      int dir = (pType == POSITION_TYPE_BUY) ? 1 : -1;
      datetime openTime = (datetime)PositionGetInteger(POSITION_TIME);
      double curSl = PositionGetDouble(POSITION_SL);
      int barsIn = (int)MathFloor((double)(time[idx] - openTime) / barSec);
      if(barsIn < 0) barsIn = 0;

      // Close-based SL check (when InpSlTrig == TRIG_CLOSE)
      if(InpSlTrig == TRIG_CLOSE && curSl > 0.0)
      {
         bool slCloseHit = (dir == 1) ? (close[idx] <= curSl) : (close[idx] >= curSl);
         if(slCloseHit)
         {
            if(g_trade.PositionClose(ticket))
               EmitAlert("SL CLOSE EXIT #" + IntegerToString((long)ticket), time[idx]);
            continue;
         }
      }

      if(barsIn < InpRevExitMinBars) continue;

      bool rsiHit = (InpUseRsiExit && (rsiExit[idx] > InpRsiOB || rsiExit[idx] < InpRsiOS));
      bool emaHit = (InpUseEmaExit &&
         ((dir == 1  && emaDnStreak[idx] >= InpRevExitConfirm && emaDnStreak[idx] <= barsIn) ||
          (dir == -1 && emaUpStreak[idx] >= InpRevExitConfirm && emaUpStreak[idx] <= barsIn)));
      if(rsiHit || emaHit)
      {
         string why = rsiHit ? "RSI EXIT" : "EMA 3/5 EXIT";
         if(g_trade.PositionClose(ticket))
            EmitAlert(why + " #" + IntegerToString((long)ticket) + " @ " +
                      DoubleToString(close[idx], _Digits), time[idx]);
      }
   }
}

int GetServerUtcOffsetMin()
{
   datetime tc = TimeCurrent();
   datetime tg = TimeGMT();
   if(tg > 0 && tc > 0)
   {
      int diffMin = (int)MathRound(((double)(tc - tg)) / 900.0) * 15;
      if(diffMin >= -720 && diffMin <= 840) return diffMin;
   }
   return InpFallbackSrvUtcMin;
}

int GetTzOffsetFromServerSec(ENUM_AMB_TZ tzMode)
{
   if(tzMode == TZ_EXCHANGE) return 0;
   int srvMin = GetServerUtcOffsetMin();
   int tgtMin = (tzMode == TZ_IST) ? 330 : 0;
   return (tgtMin - srvMin) * 60;
}

bool IsInSessionWindow(datetime barTime)
{
   if(!InpUseSession) return true;
   int dash = StringFind(InpSessionStr, "-");
   if(dash <= 0) return true;
   int startHHMM = (int)StringToInteger(StringSubstr(InpSessionStr, 0, dash));
   int endHHMM   = (int)StringToInteger(StringSubstr(InpSessionStr, dash + 1));
   datetime adj  = barTime + GetTzOffsetFromServerSec(InpSessTz);
   MqlDateTime dt;
   TimeToStruct(adj, dt);
   int hhmm = dt.hour * 100 + dt.min;
   if(startHHMM <= endHHMM) return (hhmm >= startHHMM && hhmm <= endHHMM);
   return (hhmm >= startHHMM || hhmm <= endHHMM);
}

void CalcEMA(const double &src[], int period, double &out[])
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

void CalcSMA(const double &src[], int period, double &out[])
{
   int n = ArraySize(src);
   ArrayResize(out, n);
   if(n == 0) return;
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

void CalcATR(const double &high[], const double &low[], const double &close[],
             int n, int period, double minFloor, double &out[])
{
   ArrayResize(out, n);
   if(n == 0) return;
   double tr[];
   ArrayResize(tr, n);
   for(int i = 0; i < n; i++)
   {
      if(i == 0) tr[i] = MathMax(minFloor, high[i] - low[i]);
      else
      {
         double pc = close[i - 1];
         double v1 = high[i] - low[i];
         double v2 = MathAbs(high[i] - pc);
         double v3 = MathAbs(low[i] - pc);
         tr[i] = MathMax(minFloor, MathMax(v1, MathMax(v2, v3)));
      }
   }
   int len = MathMax(1, period);
   double rma = tr[0];
   out[0] = rma;
   for(int i = 1; i < n; i++)
   {
      rma = (rma * (len - 1) + tr[i]) / len;
      out[i] = MathMax(minFloor, rma);
   }
}

void CalcRSI(const double &close[], int n, int period, double &out[])
{
   ArrayResize(out, n);
   if(n == 0) return;
   for(int i = 0; i < n; i++) out[i] = 50.0;
   if(n < 2) return;
   int p = MathMax(2, period);
   double avgGain = 0.0, avgLoss = 0.0;
   for(int i = 1; i < n; i++)
   {
      double diff = close[i] - close[i - 1];
      double gain = (diff > 0.0) ? diff : 0.0;
      double loss = (diff < 0.0) ? -diff : 0.0;
      if(i <= p)
      {
         avgGain += gain;
         avgLoss += loss;
         if(i == p) { avgGain /= p; avgLoss /= p; }
         double rs = (avgLoss == 0.0) ? 100.0 : avgGain / avgLoss;
         out[i] = 100.0 - 100.0 / (1.0 + rs);
      }
      else
      {
         avgGain = (avgGain * (p - 1) + gain) / p;
         avgLoss = (avgLoss * (p - 1) + loss) / p;
         double rs = (avgLoss == 0.0) ? 100.0 : avgGain / avgLoss;
         out[i] = 100.0 - 100.0 / (1.0 + rs);
      }
   }
}

void LoadMtfPivots(ENUM_TIMEFRAMES tf, int swingLen, SMtfPivot &pivots[])
{
   ArrayResize(pivots, 0);
   MqlRates rates[];
   ArraySetAsSeries(rates, false);
   int tfSecCheck = PeriodSeconds(tf);
   if(tfSecCheck <= 0) tfSecCheck = 900;
   int needMtf = (int)MathCeil((MathMax(10, InpHistDays) * 86400.0) / tfSecCheck) + 300;
   int fetchBars = MathMin(20000, MathMax(1500, needMtf));
   int copied = CopyRates(_Symbol, tf, 0, fetchBars, rates);
   if(copied < swingLen * 2 + 1) return;
   int tfSec = PeriodSeconds(tf);
   if(tfSec <= 0) tfSec = 900;

   for(int p = swingLen; p < copied - swingLen; p++)
   {
      datetime confTime = rates[p + swingLen].time + tfSec - 1;
      bool isPH = true, isPL = true;
      double phVal = rates[p].high, plVal = rates[p].low;
      for(int k = p - swingLen; k <= p + swingLen; k++)
      {
         if(k == p) continue;
         if(rates[k].high >= phVal) isPH = false;
         if(rates[k].low  <= plVal) isPL = false;
         if(!isPH && !isPL) break;
      }
      if(isPH)
      {
         int sz = ArraySize(pivots);
         ArrayResize(pivots, sz + 1);
         pivots[sz].confirmTime = confTime; pivots[sz].price = phVal; pivots[sz].isSupport = false;
      }
      if(isPL)
      {
         int sz = ArraySize(pivots);
         ArrayResize(pivots, sz + 1);
         pivots[sz].confirmTime = confTime; pivots[sz].price = plVal; pivots[sz].isSupport = true;
      }
   }
}

double GetLastMtfLevel(const SMtfPivot &pivots[], datetime barCloseTime, bool wantSupport)
{
   double last = 0.0;
   for(int i = 0; i < ArraySize(pivots); i++)
   {
      if(pivots[i].confirmTime <= barCloseTime)
      {
         if(pivots[i].isSupport == wantSupport) last = pivots[i].price;
      }
      else break;
   }
   return last;
}

bool TouchLevelBuy(double lo, double hi, double lvl, double tol, double entryLvl, double maxDist)
{
   if(lvl <= 0.0) return false;
   return (lvl <= entryLvl && (entryLvl - lvl) <= maxDist && lo <= lvl + tol && hi >= lvl - tol);
}

bool TouchLevelSell(double lo, double hi, double lvl, double tol, double entryLvl, double maxDist)
{
   if(lvl <= 0.0) return false;
   return (lvl >= entryLvl && (lvl - entryLvl) <= maxDist && hi >= lvl - tol && lo <= lvl + tol);
}

void DrawRect(string name, datetime t1, double p1, datetime t2, double p2, color col, bool fillBox)
{
   if(ObjectFind(0, name) < 0) ObjectCreate(0, name, OBJ_RECTANGLE, 0, t1, p1, t2, p2);
   ObjectSetInteger(0, name, OBJPROP_TIME, 0, t1);
   ObjectSetDouble(0,  name, OBJPROP_PRICE, 0, p1);
   ObjectSetInteger(0, name, OBJPROP_TIME, 1, t2);
   ObjectSetDouble(0,  name, OBJPROP_PRICE, 1, p2);
   ObjectSetInteger(0, name, OBJPROP_COLOR, col);
   ObjectSetInteger(0, name, OBJPROP_FILL, fillBox);
   ObjectSetInteger(0, name, OBJPROP_BACK, true);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, 1);
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
}

void DrawHLine(string name, double price, color col, int width, ENUM_LINE_STYLE style)
{
   if(ObjectFind(0, name) < 0) ObjectCreate(0, name, OBJ_HLINE, 0, 0, price);
   ObjectSetDouble(0,  name, OBJPROP_PRICE, price);
   ObjectSetInteger(0, name, OBJPROP_COLOR, col);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, width);
   ObjectSetInteger(0, name, OBJPROP_STYLE, style);
   ObjectSetInteger(0, name, OBJPROP_BACK, true);
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
}

void DrawTrendSeg(string name, datetime t1, double p1, datetime t2, double p2,
                  color col, int width, ENUM_LINE_STYLE style)
{
   if(ObjectFind(0, name) < 0) ObjectCreate(0, name, OBJ_TREND, 0, t1, p1, t2, p2);
   ObjectSetInteger(0, name, OBJPROP_TIME, 0, t1);
   ObjectSetDouble(0,  name, OBJPROP_PRICE, 0, p1);
   ObjectSetInteger(0, name, OBJPROP_TIME, 1, t2);
   ObjectSetDouble(0,  name, OBJPROP_PRICE, 1, p2);
   ObjectSetInteger(0, name, OBJPROP_COLOR, col);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, width);
   ObjectSetInteger(0, name, OBJPROP_STYLE, style);
   ObjectSetInteger(0, name, OBJPROP_RAY_RIGHT, false);
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
}

void DrawArrowObj(string name, datetime t, double price, bool isBuy)
{
   ENUM_OBJECT kind = isBuy ? OBJ_ARROW_BUY : OBJ_ARROW_SELL;
   if(ObjectFind(0, name) < 0) ObjectCreate(0, name, kind, 0, t, price);
   ObjectSetInteger(0, name, OBJPROP_TIME, 0, t);
   ObjectSetDouble(0,  name, OBJPROP_PRICE, 0, price);
   ObjectSetInteger(0, name, OBJPROP_COLOR, isBuy ? clrLime : clrRed);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, 2);
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
}

string FmtVolShort(double v)
{
   if(v >= 1000000.0) return DoubleToString(v / 1000000.0, 1) + "M";
   if(v >= 1000.0)    return DoubleToString(v / 1000.0, 1) + "K";
   return DoubleToString(v, 0);
}

string FmtSignedUsd(double v)
{
   return (v < 0.0 ? "-$" : "$") + DoubleToString(MathAbs(v), 2);
}

string MonthAbbr(int mon)
{
   string m[12] = {"Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"};
   if(mon >= 1 && mon <= 12) return m[mon - 1];
   return "Jan";
}

void DrawDashBox(string name, int x, int y, int w, int h, color bgCol, color borderCol, int zOrder)
{
   if(ObjectFind(0, name) < 0) ObjectCreate(0, name, OBJ_RECTANGLE_LABEL, 0, 0, 0);
   ObjectSetInteger(0, name, OBJPROP_CORNER, CORNER_LEFT_UPPER);
   ObjectSetInteger(0, name, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, name, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, name, OBJPROP_XSIZE, w);
   ObjectSetInteger(0, name, OBJPROP_YSIZE, h);
   ObjectSetInteger(0, name, OBJPROP_BGCOLOR, bgCol);
   ObjectSetInteger(0, name, OBJPROP_COLOR, borderCol);
   ObjectSetInteger(0, name, OBJPROP_BORDER_TYPE, BORDER_FLAT);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, 1);
   ObjectSetInteger(0, name, OBJPROP_BACK, false);
   ObjectSetInteger(0, name, OBJPROP_ZORDER, zOrder);
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
}

void DrawDashText(string name, int x, int y, string txt, color col, int fontSize,
                  ENUM_ANCHOR_POINT anchor, bool isBold, int zOrder)
{
   if(ObjectFind(0, name) < 0) ObjectCreate(0, name, OBJ_LABEL, 0, 0, 0);
   ObjectSetInteger(0, name, OBJPROP_CORNER, CORNER_LEFT_UPPER);
   ObjectSetInteger(0, name, OBJPROP_ANCHOR, anchor);
   ObjectSetInteger(0, name, OBJPROP_XDISTANCE, x);
   ObjectSetInteger(0, name, OBJPROP_YDISTANCE, y);
   ObjectSetInteger(0, name, OBJPROP_FONTSIZE, fontSize);
   ObjectSetString(0,  name, OBJPROP_FONT, isBold ? "Arial Bold" : "Consolas");
   ObjectSetString(0,  name, OBJPROP_TEXT, txt);
   ObjectSetInteger(0, name, OBJPROP_COLOR, col);
   ObjectSetInteger(0, name, OBJPROP_BACK, false);
   ObjectSetInteger(0, name, OBJPROP_ZORDER, zOrder);
   ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
}

void DrawDashRow(string key, int cardX, int cardW, int rowY, string leftTxt,
                 string rightTxt, color rightCol, int fSize)
{
   int padX = 9;
   DrawDashText(g_prefix + "DL_" + key, cardX + padX, rowY, leftTxt, C'148,163,184', fSize,
                ANCHOR_LEFT_UPPER, false, 12);
   DrawDashText(g_prefix + "DR_" + key, cardX + cardW - padX, rowY, rightTxt, rightCol, fSize,
                ANCHOR_RIGHT_UPPER, true, 12);
}

void DrawDashBar(string key, int cardX, int cardW, int barY, int barH, color bgCol,
                 string titleTxt, int fSize)
{
   DrawDashBox(g_prefix + "DB_" + key, cardX, barY, cardW, barH, bgCol, bgCol, 11);
   DrawDashText(g_prefix + "DT_" + key, cardX + cardW / 2, barY + 2, titleTxt, clrWhite,
                fSize, ANCHOR_UPPER, true, 12);
}

void DeleteRetestCallout()
{
   ObjectDelete(0, g_prefix + "RT_BOX");
   ObjectDelete(0, g_prefix + "RT_T1");
   ObjectDelete(0, g_prefix + "RT_T2");
   ObjectDelete(0, g_prefix + "RT_TAIL");
}

void UpdateRetestCalloutPos()
{
   if(!g_rtActive || !InpShowRetestBox || g_rtAnchorTime <= 0)
   {
      DeleteRetestCallout();
      return;
   }
   int ax = 0, ay = 0;
   if(!ChartTimePriceToXY(0, 0, g_rtAnchorTime, g_rtAnchorPrice, ax, ay))
   {
      DeleteRetestCallout();
      return;
   }
   int chartW = (int)ChartGetInteger(0, CHART_WIDTH_IN_PIXELS, 0);
   int chartH = (int)ChartGetInteger(0, CHART_HEIGHT_IN_PIXELS, 0);
   int fTitle = MathMax(8, InpTblFontSize);
   int fSub   = MathMax(7, InpTblFontSize - 1);
   int estW   = MathMax(StringLen(g_rtTitle) * (fTitle - 1) + 28,
                        StringLen(g_rtSub)   * (fSub - 1)   + 22);
   int boxW   = MathMax(250, MathMin(390, estW));
   int boxH   = 40;
   int boxX   = ax - boxW / 2;
   if(boxX < 6) boxX = 6;
   if(chartW > boxW + 10 && boxX + boxW > chartW - 6) boxX = chartW - boxW - 6;

   int boxY = (g_rtDir == -1) ? (ay - boxH - 12) : (ay + 12);
   if(boxY < 18) boxY = 18;
   if(chartH > boxH + 20 && boxY + boxH > chartH - 18) boxY = chartH - boxH - 18;

   color bgOrange  = C'232,146,24';
   color bdrOrange = C'184,100,12';
   color txtDark   = C'28,22,12';

   DrawDashBox(g_prefix + "RT_BOX", boxX, boxY, boxW, boxH, bgOrange, bdrOrange, 14);
   DrawDashText(g_prefix + "RT_T1", boxX + boxW / 2, boxY + 5, g_rtTitle, txtDark,
                fTitle, ANCHOR_UPPER, true, 15);
   DrawDashText(g_prefix + "RT_T2", boxX + boxW / 2, boxY + 22, g_rtSub, txtDark,
                fSub, ANCHOR_UPPER, false, 15);

   string tailNm = g_prefix + "RT_TAIL";
   if(ObjectFind(0, tailNm) < 0)
      ObjectCreate(0, tailNm, OBJ_ARROW, 0, g_rtAnchorTime, g_rtAnchorPrice);
   ObjectSetInteger(0, tailNm, OBJPROP_TIME, 0, g_rtAnchorTime);
   ObjectSetDouble(0,  tailNm, OBJPROP_PRICE, 0, g_rtAnchorPrice);
   ObjectSetInteger(0, tailNm, OBJPROP_ARROWCODE, (g_rtDir == -1) ? 242 : 241);
   ObjectSetInteger(0, tailNm, OBJPROP_COLOR, bgOrange);
   ObjectSetInteger(0, tailNm, OBJPROP_WIDTH, 2);
   ObjectSetInteger(0, tailNm, OBJPROP_SELECTABLE, false);
}

void CalcTradeLevels(int i, int dir, const double &high[], const double &low[], const double &close[],
                     const double &slAtr[], const double &slBuf[], double minFloor,
                     double &outSl, double &outTp)
{
   double buf = InpUseSlBuffer ? slBuf[i] : 0.0;
   double sl;
   if(InpSlMethod == SL_MANUAL_DIST)
   {
      double slDist = UsdToPriceDist(InpSlManualUsd);
      sl = (dir == 1) ? close[i] - slDist : close[i] + slDist;
   }
   else if(InpSlMethod == SL_ATR)
   {
      sl = (dir == 1) ? close[i] - slAtr[i] : close[i] + slAtr[i];
   }
   else
   {
      sl = (dir == 1) ? low[i] - buf : high[i] + buf;
   }
   double risk = MathMax(minFloor, MathAbs(close[i] - sl));
   double tpDist = (InpTpMethod == TP_RR_MULT) ? risk * InpTpRr : UsdToPriceDist(InpTpManualUsd);
   double tp = (dir == 1) ? close[i] + tpDist : close[i] - tpDist;
   outSl = NormalizeDouble(sl, _Digits);
   outTp = NormalizeDouble(tp, _Digits);
}

void RunAmbEngine(bool allowLiveTrade)
{
   MqlRates rates[];
   ArraySetAsSeries(rates, false);
   int pSec = PeriodSeconds(_Period);
   if(pSec <= 0) pSec = 300;
   int targetDays = MathMax(10, InpHistDays);
   int barsForDays = (int)MathCeil((targetDays * 86400.0) / pSec) + 300;
   int maxBars = MathMin(20000, MathMax(InpHistoryBars, barsForDays));
   int n = CopyRates(_Symbol, _Period, 0, maxBars, rates);
   if(n < 40) return;

   datetime time[];
   double open[], high[], low[], close[], vols[];
   ArrayResize(time, n); ArrayResize(open, n); ArrayResize(high, n);
   ArrayResize(low, n); ArrayResize(close, n); ArrayResize(vols, n);

   double posVols[];
   ArrayResize(posVols, n);
   int posCount = 0;
   for(int i = 0; i < n; i++)
   {
      time[i]  = rates[i].time;
      open[i]  = rates[i].open;
      high[i]  = rates[i].high;
      low[i]   = rates[i].low;
      close[i] = rates[i].close;
      vols[i]  = (double)rates[i].tick_volume;
      if(vols[i] > 0.0) posVols[posCount++] = vols[i];
   }
   ArrayResize(posVols, posCount);
   double p95Vol = 0.0;
   if(posCount > 0)
   {
      ArraySort(posVols);
      p95Vol = posVols[(int)MathFloor((posCount - 1) * 0.95)];
   }
   bool useRelVolFallback = (InpUseCustomVol && InpCustomMinVol > 0.0 && posCount > 0 && p95Vol < InpCustomMinVol);

   double minFloor = GetMinFloor();
   double usdScale = GetUsdPerPriceMove();

   double atr14[], atrFilter[], atr50[], slAtr[], slBuf[], angleAtr[];
   CalcATR(high, low, close, n, 14, minFloor, atr14);
   CalcSMA(atr14, 200, atrFilter);
   CalcATR(high, low, close, n, 50, minFloor, atr50);
   CalcATR(high, low, close, n, InpSlAtrLen, minFloor, slAtr);
   for(int i = 0; i < n; i++) slAtr[i] *= InpSlAtrMult;
   CalcATR(high, low, close, n, InpSlBufferLen, minFloor, slBuf);
   for(int i = 0; i < n; i++) slBuf[i] *= InpSlBufferMult;
   CalcATR(high, low, close, n, InpAngleAtrLen, minFloor, angleAtr);

   // Special Color MA
   double maSrc[];
   ArrayResize(maSrc, n);
   for(int i = 0; i < n; i++)
   {
      switch(InpColorMaSrc)
      {
         case SRC_OPEN: maSrc[i] = open[i]; break;
         case SRC_HIGH: maSrc[i] = high[i]; break;
         case SRC_LOW:  maSrc[i] = low[i]; break;
         case SRC_HL2:  maSrc[i] = (high[i] + low[i]) * 0.5; break;
         case SRC_HLC3: maSrc[i] = (high[i] + low[i] + close[i]) / 3.0; break;
         default:       maSrc[i] = close[i]; break;
      }
   }
   double colorMa[];
   if(InpMaType == MA_SIMPLE) CalcSMA(maSrc, InpColorMaLen, colorMa);
   else                       CalcEMA(maSrc, InpColorMaLen, colorMa);

   // MACD + EMA3 / EMA5 / EMA200 + RSI
   double emaFastMacd[], emaSlowMacd[], macdLine[], macdSig[], macdHist[];
   CalcEMA(close, MathMax(1, InpMacdFast), emaFastMacd);
   CalcEMA(close, MathMax(2, InpMacdSlow), emaSlowMacd);
   ArrayResize(macdLine, n);
   for(int i = 0; i < n; i++) macdLine[i] = emaFastMacd[i] - emaSlowMacd[i];
   CalcEMA(macdLine, MathMax(1, InpMacdSig), macdSig);
   ArrayResize(macdHist, n);
   for(int i = 0; i < n; i++) macdHist[i] = macdLine[i] - macdSig[i];

   double ema3[], ema5[], ema200[], rsiExit[];
   CalcEMA(close, 3, ema3);
   CalcEMA(close, 5, ema5);
   CalcEMA(close, 200, ema200);
   CalcRSI(close, n, InpRsiLen, rsiExit);

   int emaDnStreak[], emaUpStreak[];
   ArrayResize(emaDnStreak, n); ArrayResize(emaUpStreak, n);
   int lastGe = -1, lastLe = -1;
   for(int i = 0; i < n; i++)
   {
      if(ema3[i] >= ema5[i]) lastGe = i;
      if(ema3[i] <= ema5[i]) lastLe = i;
      emaDnStreak[i] = (lastGe >= 0) ? (i - lastGe) : 9999;
      emaUpStreak[i] = (lastLe >= 0) ? (i - lastLe) : 9999;
   }

   // Live bar-close reversal exit check (runs right on new bar open)
   if(allowLiveTrade)
      ManageLiveBarCloseExits(time, close, n, rsiExit, emaDnStreak, emaUpStreak);

   // Trend Follower Range Filter (period=22, mult=6)
   double absDiff[], avrng[], smrng[], rfArr[];
   ArrayResize(absDiff, n); ArrayResize(rfArr, n);
   absDiff[0] = 0.0;
   for(int i = 1; i < n; i++) absDiff[i] = MathAbs(close[i] - close[i - 1]);
   CalcEMA(absDiff, 22, avrng);
   CalcEMA(avrng, 43, smrng);
   for(int i = 0; i < n; i++) smrng[i] *= 6.0;
   double rf = close[0];
   for(int i = 0; i < n; i++)
   {
      double prevRf = rf;
      if(close[i] > prevRf) rf = (close[i] - smrng[i] < prevRf) ? prevRf : close[i] - smrng[i];
      else                  rf = (close[i] + smrng[i] > prevRf) ? prevRf : close[i] + smrng[i];
      rfArr[i] = rf;
   }

   double volSma[];
   CalcSMA(vols, MathMax(1, InpVolLookback), volSma);

   SMtfPivot mtf1[], mtf2[], mtf3[];
   if(InpUseMtfRetest || InpShowPivotLines)
   {
      LoadMtfPivots(InpMtfTf1, MathMax(2, InpMtfSwingLen), mtf1);
      LoadMtfPivots(InpMtfTf2, MathMax(2, InpMtfSwingLen), mtf2);
      LoadMtfPivots(InpMtfTf3, MathMax(2, InpMtfSwingLen), mtf3);
   }

   double effPressure = (InpSigMode == SIG_EASY) ? 55.0 : (InpSigMode == SIG_NORMAL) ? 65.0 : 75.0;
   double effBody     = (InpSigMode == SIG_EASY) ? 45.0 : (InpSigMode == SIG_NORMAL) ? 55.0 : 65.0;
   double effSpike    = (InpSigMode == SIG_EASY) ? 1.2  : (InpSigMode == SIG_NORMAL) ? 1.5  : 2.0;

   datetime histCutoff = InpUseHistLimit ? (time[n - 1] - InpHistDays * 86400) : 0;
   int chartBarSec = PeriodSeconds(_Period);
   if(chartBarSec <= 0) chartBarSec = 300;

   SBox demandBoxes[], supplyBoxes[], bullScobs[], bearScobs[];
   double latestChartSup = 0.0, latestChartRes = 0.0;
   int swingLen = MathMax(2, InpSwingLength);

   bool     hasPending = false;
   int      pendDir = 0, pendSigBar = -1;
   double   pendSigLvl = 0.0, pendEntry = 0.0, pendSl = 0.0, pendTp = 0.0;

   STrade   activeTrade;
   activeTrade.done = true;

   double dayPnl = 0.0, weekPnl = 0.0, monthPnl = 0.0;
   int    dayT = 0, dayW = 0, dayL = 0, dayB = 0;
   int    wkT = 0, wkW = 0, wkL = 0, wkB = 0;
   int    moT = 0, moW = 0, moL = 0, moB = 0;
   int    totW = 0, totL = 0, totB = 0, rsiExits = 0, emaExits = 0;

   int prevDayKey = -1, prevMonthKey = -1;
   bool prevIsMonday = false;
   int tzResSec = GetTzOffsetFromServerSec(InpResetTz);

   // Trade-First queues: defer ALL chart object deletions/redraws until AFTER live trade execution
   int      qArrBar[];  double qArrPx[];   bool qArrBuy[];
   int      qTdBar[];   int    qTdVal[];   bool qTdUp[];
   int      qTrBar[];   datetime qTrT1[];  double qTrP1[];  datetime qTrT2[];  double qTrP2[];  bool qTrWin[];
   int      qArrCnt = 0, qTdCnt = 0, qTrCnt = 0;

   double lastBuyPct = 50.0, lastVolMin = 0.0, lastVolMax = 0.0, lastVolNow = 0.0;
   double lastBodyPct = 0.0, lastMacdHist = 0.0;
   bool lastVolOk = false, lastTrendOk = false, lastSessOk = true, lastMacdOkL = false, lastMacdOkS = false;
   bool lastStrong = false, lastPressOk = false;
   int histBarsCount = 0;
   datetime firstHistTime = 0;

   for(int i = 0; i < n; i++)
   {
      bool isConfirmed = (i < n - 1);
      bool histOk = (!InpUseHistLimit || time[i] >= histCutoff);
      if(histOk)
      {
         histBarsCount++;
         if(firstHistTime == 0) firstHistTime = time[i];
      }
      datetime barCloseTime = time[i] + chartBarSec - 1;

      MqlDateTime dts;
      TimeToStruct(time[i] + tzResSec, dts);
      int dayKey   = dts.year * 10000 + dts.mon * 100 + dts.day;
      int monthKey = dts.year * 100 + dts.mon;
      bool isMon   = (dts.day_of_week == 1);
      if(isConfirmed)
      {
         if(prevDayKey >= 0 && dayKey != prevDayKey && InpUseDailyReset)
         { dayPnl = 0.0; dayT = 0; dayW = 0; dayL = 0; dayB = 0; }
         if(isMon && !prevIsMonday)
         { weekPnl = 0.0; wkT = 0; wkW = 0; wkL = 0; wkB = 0; }
         if(prevMonthKey >= 0 && monthKey != prevMonthKey)
         { monthPnl = 0.0; moT = 0; moW = 0; moL = 0; moB = 0; }
         prevDayKey = dayKey; prevIsMonday = isMon; prevMonthKey = monthKey;
      }

      // SCOB detection
      if(i >= 2 && histOk && InpShowPressure)
      {
         bool detBull = (open[i-2] > close[i-2] && close[i-1] > open[i-1] && close[i] > open[i] &&
                         low[i-1] < low[i-2] && close[i] > high[i-1]);
         bool detBear = (open[i-2] < close[i-2] && close[i-1] < open[i-1] && close[i] < open[i] &&
                         high[i-1] > high[i-2] && close[i] < low[i-1]);
         if(detBull && (!InpVolFilterScob || atr14[i] > atrFilter[i]))
         {
            int sz = ArraySize(bullScobs); ArrayResize(bullScobs, sz + 1);
            bullScobs[sz].active = true; bullScobs[sz].isBull = true;
            bullScobs[sz].top = high[i-1]; bullScobs[sz].bottom = low[i-1];
            bullScobs[sz].startIdx = i - 1; bullScobs[sz].tStart = time[i-1]; bullScobs[sz].tEnd = time[n-1];
         }
         if(detBear && (!InpVolFilterScob || atr14[i] > atrFilter[i]))
         {
            int sz = ArraySize(bearScobs); ArrayResize(bearScobs, sz + 1);
            bearScobs[sz].active = true; bearScobs[sz].isBull = false;
            bearScobs[sz].top = high[i-1]; bearScobs[sz].bottom = low[i-1];
            bearScobs[sz].startIdx = i - 1; bearScobs[sz].tStart = time[i-1]; bearScobs[sz].tEnd = time[n-1];
         }
      }
      double bullMit = (InpMitStyle == TRIG_CLOSE) ? close[i] : low[i];
      double bearMit = (InpMitStyle == TRIG_CLOSE) ? close[i] : high[i];
      for(int k = 0; k < ArraySize(bullScobs); k++)
         if(bullScobs[k].active && bullScobs[k].startIdx < i && bullScobs[k].bottom > bullMit)
         { bullScobs[k].active = false; bullScobs[k].tEnd = time[i]; }
      for(int k = 0; k < ArraySize(bearScobs); k++)
         if(bearScobs[k].active && bearScobs[k].startIdx < i && bearScobs[k].top < bearMit)
         { bearScobs[k].active = false; bearScobs[k].tEnd = time[i]; }

      // Chart TF Pivot S/R + MAIN OB Boxes
      if(i >= swingLen * 2)
      {
         int pIdx = i - swingLen;
         bool isPH = true, isPL = true;
         double ph = high[pIdx], pl = low[pIdx];
         for(int k = pIdx - swingLen; k <= pIdx + swingLen; k++)
         {
            if(k == pIdx) continue;
            if(high[k] >= ph) isPH = false;
            if(low[k]  <= pl) isPL = false;
            if(!isPH && !isPL) break;
         }
         double atrBuf = atr50[i] * ((double)InpBoxWidth / 10.0);
         if(isPH)
         {
            latestChartRes = ph;
            if(histOk && InpShowSrZones)
            {
               double bTop = ph, bBot = ph - atrBuf, poi = (bTop + bBot) * 0.5;
               bool ok = true;
               for(int z = 0; z < ArraySize(supplyBoxes); z++)
                  if(supplyBoxes[z].active &&
                     MathAbs(poi - (supplyBoxes[z].top + supplyBoxes[z].bottom) * 0.5) <= atr50[i] * 2.0)
                  { ok = false; break; }
               if(ok)
               {
                  int sz = ArraySize(supplyBoxes); ArrayResize(supplyBoxes, sz + 1);
                  supplyBoxes[sz].active = true; supplyBoxes[sz].isBull = false;
                  supplyBoxes[sz].top = bTop; supplyBoxes[sz].bottom = bBot;
                  supplyBoxes[sz].startIdx = pIdx; supplyBoxes[sz].tStart = time[pIdx]; supplyBoxes[sz].tEnd = time[n-1];
               }
            }
         }
         else if(isPL)
         {
            latestChartSup = pl;
            if(histOk && InpShowSrZones)
            {
               double bBot = pl, bTop = pl + atrBuf, poi = (bTop + bBot) * 0.5;
               bool ok = true;
               for(int z = 0; z < ArraySize(demandBoxes); z++)
                  if(demandBoxes[z].active &&
                     MathAbs(poi - (demandBoxes[z].top + demandBoxes[z].bottom) * 0.5) <= atr50[i] * 2.0)
                  { ok = false; break; }
               if(ok)
               {
                  int sz = ArraySize(demandBoxes); ArrayResize(demandBoxes, sz + 1);
                  demandBoxes[sz].active = true; demandBoxes[sz].isBull = true;
                  demandBoxes[sz].top = bTop; demandBoxes[sz].bottom = bBot;
                  demandBoxes[sz].startIdx = pIdx; demandBoxes[sz].tStart = time[pIdx]; demandBoxes[sz].tEnd = time[n-1];
               }
            }
         }
      }
      for(int z = 0; z < ArraySize(supplyBoxes); z++)
         if(supplyBoxes[z].active && supplyBoxes[z].startIdx + swingLen < i && close[i] >= supplyBoxes[z].top)
         { supplyBoxes[z].active = false; supplyBoxes[z].tEnd = time[i]; }
      for(int z = 0; z < ArraySize(demandBoxes); z++)
         if(demandBoxes[z].active && demandBoxes[z].startIdx + swingLen < i && close[i] <= demandBoxes[z].bottom)
         { demandBoxes[z].active = false; demandBoxes[z].tEnd = time[i]; }

      // Volume Pressure evaluation
      double rng = MathMax(high[i] - low[i], minFloor);
      double closePos = (close[i] - low[i]) / rng;
      bool isGreen = (close[i] >= open[i]);
      double buyPct  = isGreen ? MathMax(50.0, 100.0 * closePos) : MathMin(50.0, 100.0 * closePos);
      double sellPct = 100.0 - buyPct;
      double bodyPct = (100.0 * MathAbs(close[i] - open[i])) / rng;
      bool strongBull = (close[i] > open[i] && bodyPct >= effBody && close[i] > (high[i] + low[i]) * 0.5);
      bool strongBear = (close[i] < open[i] && bodyPct >= effBody && close[i] < (high[i] + low[i]) * 0.5);

      bool useCustomRange = (InpUseCustomVol && !useRelVolFallback);
      double vMin = useCustomRange ? InpCustomMinVol : (useRelVolFallback ? volSma[i] * 0.5 : volSma[i] * effSpike);
      double vMax = useCustomRange ? InpCustomMaxVol : (useRelVolFallback ? volSma[i] * 5.0 : volSma[i] * InpMaxVolMult);
      bool volOk = (!InpUseVolumeFilter || posCount == 0 || (vols[i] > vMin && (!InpUseMaxVol || vols[i] <= vMax)));

      bool trendOkL = (!InpUseTrendFilter || close[i] > ema200[i]);
      bool trendOkS = (!InpUseTrendFilter || close[i] < ema200[i]);

      bool macdOkL = (!InpUseMacdFilter ||
         (InpMacdMode == MACD_HISTOGRAM ? macdHist[i] > 0.0 :
          InpMacdMode == MACD_LINE_CROSS ? macdLine[i] > macdSig[i] : macdLine[i] > 0.0));
      bool macdOkS = (!InpUseMacdFilter ||
         (InpMacdMode == MACD_HISTOGRAM ? macdHist[i] < 0.0 :
          InpMacdMode == MACD_LINE_CROSS ? macdLine[i] < macdSig[i] : macdLine[i] < 0.0));

      bool inSess = IsInSessionWindow(time[i]);
      bool rawBuy  = (InpUseVPSignal && InpEnableBuySell && strongBull && buyPct >= effPressure &&
                      volOk && trendOkL && macdOkL && inSess && histOk);
      bool rawSell = (InpUseVPSignal && InpEnableBuySell && strongBear && sellPct >= effPressure &&
                      volOk && trendOkS && macdOkS && inSess && histOk);

      if(i == n - 1)
      {
         lastBuyPct = buyPct; lastBodyPct = bodyPct; lastStrong = (strongBull || strongBear);
         lastPressOk = (buyPct >= effPressure || sellPct >= effPressure);
         lastVolNow = vols[i]; lastVolMin = vMin; lastVolMax = vMax;
         lastVolOk = volOk; lastTrendOk = (trendOkL || trendOkS);
         lastSessOk = inSess; lastMacdOkL = macdOkL; lastMacdOkS = macdOkS;
         lastMacdHist = macdHist[i];
      }

      if(InpShowTdSeq && i >= 4 && i >= n - 200)
      {
         int tdUp = 0, tdDn = 0;
         for(int b = i; b >= 4 && close[b] > close[b - 4] && tdUp < 10; b--) tdUp++;
         for(int b = i; b >= 4 && close[b] < close[b - 4] && tdDn < 10; b--) tdDn++;
         if(tdUp == 7 || tdUp == 8 || tdUp == 9)
         {
            ArrayResize(qTdBar, qTdCnt + 1); ArrayResize(qTdVal, qTdCnt + 1); ArrayResize(qTdUp, qTdCnt + 1);
            qTdBar[qTdCnt] = i; qTdVal[qTdCnt] = tdUp; qTdUp[qTdCnt] = true; qTdCnt++;
         }
         if(tdDn == 7 || tdDn == 8 || tdDn == 9)
         {
            ArrayResize(qTdBar, qTdCnt + 1); ArrayResize(qTdVal, qTdCnt + 1); ArrayResize(qTdUp, qTdCnt + 1);
            qTdBar[qTdCnt] = i; qTdVal[qTdCnt] = tdDn; qTdUp[qTdCnt] = false; qTdCnt++;
         }
      }

      // 1) Resolve pending retest & 2) New signal (confirmed bars only)
      if(i >= 25 && isConfirmed)
      {
         if(hasPending)
         {
            bool isInvalid = (pendDir == 1) ? (close[i] < pendSl) : (close[i] > pendSl);
            bool isTimeout = ((i - pendSigBar) >= InpRetestMaxBars);
            bool candleTouch = (pendDir == 1) ? (low[i] <= pendSigLvl) : (high[i] >= pendSigLvl);
            double maxDist = atr50[i] * InpRetestZoneMaxAtr;
            bool zoneTouch = false;
            if(InpUseZoneRetest)
            {
               if(pendDir == 1)
               {
                  for(int z = 0; z < ArraySize(demandBoxes); z++)
                     if(demandBoxes[z].active && demandBoxes[z].top <= pendEntry &&
                        (pendEntry - demandBoxes[z].top) <= maxDist &&
                        low[i] <= demandBoxes[z].top && high[i] >= demandBoxes[z].bottom)
                     { zoneTouch = true; break; }
               }
               else
               {
                  for(int z = 0; z < ArraySize(supplyBoxes); z++)
                     if(supplyBoxes[z].active && supplyBoxes[z].bottom >= pendEntry &&
                        (supplyBoxes[z].bottom - pendEntry) <= maxDist &&
                        high[i] >= supplyBoxes[z].bottom && low[i] <= supplyBoxes[z].top)
                     { zoneTouch = true; break; }
               }
            }
            bool lvlTouch = false;
            if(InpUseMtfRetest)
            {
               double tol = atr50[i] * InpMtfTouchTolAtr;
               if(pendDir == 1)
               {
                  lvlTouch = TouchLevelBuy(low[i], high[i], latestChartSup, tol, pendEntry, maxDist) ||
                             TouchLevelBuy(low[i], high[i], GetLastMtfLevel(mtf1, barCloseTime, true), tol, pendEntry, maxDist) ||
                             TouchLevelBuy(low[i], high[i], GetLastMtfLevel(mtf2, barCloseTime, true), tol, pendEntry, maxDist) ||
                             TouchLevelBuy(low[i], high[i], GetLastMtfLevel(mtf3, barCloseTime, true), tol, pendEntry, maxDist);
               }
               else
               {
                  lvlTouch = TouchLevelSell(low[i], high[i], latestChartRes, tol, pendEntry, maxDist) ||
                             TouchLevelSell(low[i], high[i], GetLastMtfLevel(mtf1, barCloseTime, false), tol, pendEntry, maxDist) ||
                             TouchLevelSell(low[i], high[i], GetLastMtfLevel(mtf2, barCloseTime, false), tol, pendEntry, maxDist) ||
                             TouchLevelSell(low[i], high[i], GetLastMtfLevel(mtf3, barCloseTime, false), tol, pendEntry, maxDist);
               }
            }
            bool rejOk = (!InpUseRetestReject || (pendDir == 1 ? close[i] > open[i] : close[i] < open[i]));
            bool touched = ((candleTouch || zoneTouch || lvlTouch) && rejOk);
            bool macdFail = (InpUseMacdFilter && InpUseMacdRetest && touched && (pendDir == 1 ? !macdOkL : !macdOkS));

            if(isInvalid || isTimeout || macdFail)
            {
               if(i == n - 2 && allowLiveTrade)
               {
                  string rsn = isInvalid ? "SL BROKEN" : (isTimeout ? "RETEST TIMEOUT" : "MACD FAIL");
                  if(InpUseFast1mBounce) DisarmFast1mBounce(rsn);
                  else if(InpUseLimitOrders) CancelAllEaPendingOrders(rsn);
               }
               hasPending = false;
            }
            else if(touched)
            {
               double ePx = pendEntry, sPx = pendSl, tPx = pendTp;
               if(InpEntryLock == LOCK_RETEST_CANDLE)
               {
                  CalcTradeLevels(i, pendDir, high, low, close, slAtr, slBuf, minFloor, sPx, tPx);
                  ePx = NormalizeDouble(close[i], _Digits);
               }
               double tpDist = MathAbs(pendTp - pendEntry);
               bool staleHit = false;
               if(InpUseStaleFilter && tpDist > 0.0)
               {
                  double prog = (pendDir == 1 ? (close[i] - pendEntry) : (pendEntry - close[i])) / tpDist * 100.0;
                  if(prog >= InpStaleMaxPct) staleHit = true;
               }
               if(!staleHit)
               {
                  activeTrade.dir = pendDir; activeTrade.entry = ePx; activeTrade.sl = sPx;
                  activeTrade.initialSl = sPx; activeTrade.tp = tPx; activeTrade.bestPx = ePx;
                  activeTrade.entryBar = i; activeTrade.entryTime = time[i];
                  activeTrade.done = false; activeTrade.beDone = false;
                  if(i == n - 2 && allowLiveTrade && !InpUseLimitOrders && !InpUseFast1mBounce)
                     OpenEaTrade(pendDir, ePx, sPx, tPx, time[i]);
                  ArrayResize(qArrBar, qArrCnt + 1); ArrayResize(qArrPx, qArrCnt + 1); ArrayResize(qArrBuy, qArrCnt + 1);
                  qArrBar[qArrCnt] = i;
                  qArrPx[qArrCnt]  = (pendDir == 1 ? low[i] - atr14[i] * 0.35 : high[i] + atr14[i] * 0.35);
                  qArrBuy[qArrCnt] = (pendDir == 1);
                  qArrCnt++;
               }
               else if(i == n - 2 && allowLiveTrade)
               {
                  if(InpUseFast1mBounce) DisarmFast1mBounce("STALE FILTER HIT");
                  else if(InpUseLimitOrders) CancelAllEaPendingOrders("STALE FILTER HIT");
               }
               hasPending = false;
            }
         }

         if(!hasPending && activeTrade.done)
         {
            if(rawBuy)
            {
               double sL, tL;
               CalcTradeLevels(i, 1, high, low, close, slAtr, slBuf, minFloor, sL, tL);
                if(InpUseRetest)
                {
                   hasPending = true; pendDir = 1; pendSigBar = i;
                   pendSigLvl = low[i]; pendEntry = NormalizeDouble(close[i], _Digits);
                   pendSl = sL; pendTp = tL;
                   if(i == n - 2 && allowLiveTrade)
                   {
                      if(InpUseFast1mBounce) ArmFast1mBounce(1, pendEntry, pendSigLvl, sL, tL, time[i]);
                      else if(InpUseLimitOrders) PlaceEaLimitOrder(1, pendEntry, sL, tL, time[i]);
                   }
                }
                else
                {
                   activeTrade.dir = 1; activeTrade.entry = NormalizeDouble(close[i], _Digits);
                   activeTrade.sl = sL; activeTrade.initialSl = sL; activeTrade.tp = tL;
                   activeTrade.bestPx = activeTrade.entry; activeTrade.entryBar = i; activeTrade.entryTime = time[i];
                   activeTrade.done = false; activeTrade.beDone = false;
                   if(i == n - 2 && allowLiveTrade)
                      OpenEaTrade(1, activeTrade.entry, sL, tL, time[i]);
                   ArrayResize(qArrBar, qArrCnt + 1); ArrayResize(qArrPx, qArrCnt + 1); ArrayResize(qArrBuy, qArrCnt + 1);
                   qArrBar[qArrCnt] = i; qArrPx[qArrCnt] = low[i] - atr14[i] * 0.35; qArrBuy[qArrCnt] = true; qArrCnt++;
                }
             }
             else if(rawSell)
             {
                double sS, tS;
                CalcTradeLevels(i, -1, high, low, close, slAtr, slBuf, minFloor, sS, tS);
                if(InpUseRetest)
                {
                   hasPending = true; pendDir = -1; pendSigBar = i;
                   pendSigLvl = high[i]; pendEntry = NormalizeDouble(close[i], _Digits);
                   pendSl = sS; pendTp = tS;
                   if(i == n - 2 && allowLiveTrade)
                   {
                      if(InpUseFast1mBounce) ArmFast1mBounce(-1, pendEntry, pendSigLvl, sS, tS, time[i]);
                      else if(InpUseLimitOrders) PlaceEaLimitOrder(-1, pendEntry, sS, tS, time[i]);
                   }
                }
               else
               {
                  activeTrade.dir = -1; activeTrade.entry = NormalizeDouble(close[i], _Digits);
                  activeTrade.sl = sS; activeTrade.initialSl = sS; activeTrade.tp = tS;
                  activeTrade.bestPx = activeTrade.entry; activeTrade.entryBar = i; activeTrade.entryTime = time[i];
                  activeTrade.done = false; activeTrade.beDone = false;
                  if(i == n - 2 && allowLiveTrade)
                     OpenEaTrade(-1, activeTrade.entry, sS, tS, time[i]);
                  ArrayResize(qArrBar, qArrCnt + 1); ArrayResize(qArrPx, qArrCnt + 1); ArrayResize(qArrBuy, qArrCnt + 1);
                  qArrBar[qArrCnt] = i; qArrPx[qArrCnt] = high[i] + atr14[i] * 0.35; qArrBuy[qArrCnt] = false; qArrCnt++;
               }
            }
         }
      }

      // 3) Simulated Trade Exit & Trailing BE (for exact stats & dashboard)
      if(!activeTrade.done && i > activeTrade.entryBar)
      {
         bool slHit = (activeTrade.dir == 1)
            ? (InpSlTrig == TRIG_WICK ? low[i] <= activeTrade.sl : close[i] <= activeTrade.sl)
            : (InpSlTrig == TRIG_WICK ? high[i] >= activeTrade.sl : close[i] >= activeTrade.sl);
         bool tpHit = (activeTrade.dir == 1) ? (high[i] >= activeTrade.tp) : (low[i] <= activeTrade.tp);
         int barsIn = i - activeTrade.entryBar;
         bool canRev = (isConfirmed && barsIn >= InpRevExitMinBars);
         bool rsiHit = (InpUseRsiExit && canRev && (rsiExit[i] > InpRsiOB || rsiExit[i] < InpRsiOS));
         bool emaHit = (InpUseEmaExit && canRev &&
            ((activeTrade.dir == 1  && emaDnStreak[i] >= InpRevExitConfirm && emaDnStreak[i] <= barsIn) ||
             (activeTrade.dir == -1 && emaUpStreak[i] >= InpRevExitConfirm && emaUpStreak[i] <= barsIn)));

         if(slHit || tpHit || rsiHit || emaHit)
         {
            double exitPx = slHit ? activeTrade.sl : (tpHit ? activeTrade.tp : close[i]);
            double pnlPts = (activeTrade.dir == 1) ? (exitPx - activeTrade.entry) : (activeTrade.entry - exitPx);
            double pnlUsd = pnlPts * usdScale;
            dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
            dayT++; wkT++; moT++;
            if(slHit && activeTrade.beDone) { dayB++; wkB++; moB++; totB++; }
            else if(slHit)                  { dayL++; wkL++; moL++; totL++; }
            else if(tpHit)                  { dayW++; wkW++; moW++; totW++; }
            else if(rsiHit)
            {
               rsiExits++;
               if(pnlUsd > 0) { dayW++; wkW++; moW++; totW++; }
               else           { dayL++; wkL++; moL++; totL++; }
            }
            else if(emaHit)
            {
               emaExits++;
               if(pnlUsd > 0) { dayW++; wkW++; moW++; totW++; }
               else           { dayL++; wkL++; moL++; totL++; }
            }
            if(InpShowHitLines)
            {
               ArrayResize(qTrBar, qTrCnt + 1); ArrayResize(qTrT1, qTrCnt + 1); ArrayResize(qTrP1, qTrCnt + 1);
               ArrayResize(qTrT2, qTrCnt + 1); ArrayResize(qTrP2, qTrCnt + 1); ArrayResize(qTrWin, qTrCnt + 1);
               qTrBar[qTrCnt] = activeTrade.entryBar;
               qTrT1[qTrCnt]  = activeTrade.entryTime; qTrP1[qTrCnt] = activeTrade.entry;
               qTrT2[qTrCnt]  = time[i];               qTrP2[qTrCnt] = exitPx;
               qTrWin[qTrCnt] = (pnlPts >= 0);
               qTrCnt++;
            }
            activeTrade.done = true;
         }
         else if(InpUseBreakEven)
         {
            activeTrade.bestPx = (activeTrade.dir == 1)
               ? MathMax(activeTrade.bestPx, high[i]) : MathMin(activeTrade.bestPx, low[i]);
            double beProfit = (activeTrade.dir == 1)
               ? (activeTrade.bestPx - activeTrade.entry) : (activeTrade.entry - activeTrade.bestPx);
            if(beProfit >= UsdToPriceDist(InpBeTriggerUsd))
            {
               double trailSl = (activeTrade.dir == 1)
                  ? (activeTrade.bestPx - UsdToPriceDist(InpBeTrailUsd))
                  : (activeTrade.bestPx + UsdToPriceDist(InpBeTrailUsd));
               double newSl = (activeTrade.dir == 1)
                  ? MathMax(trailSl, activeTrade.entry) : MathMin(trailSl, activeTrade.entry);
               if((activeTrade.dir == 1 && newSl > activeTrade.sl) ||
                  (activeTrade.dir == -1 && newSl < activeTrade.sl))
               {
                  activeTrade.sl = NormalizeDouble(newSl, _Digits);
                  activeTrade.beDone = true;
               }
            }
         }
      }
   }

   // Trade-First complete: now safely delete & redraw all chart visuals AFTER live order execution
   ObjectsDeleteAll(0, g_prefix);

   int visStart = MathMax(1, n - 80);
   int lb = MathMax(1, InpAngleLookback);
   for(int i = visStart; i < n; i++)
   {
      if(InpShowColorMa)
      {
         int prevIdx = MathMax(0, i - lb);
         double den = MathMax(minFloor, angleAtr[i]) * lb;
         double ang = 180.0 * MathArctan((colorMa[i] - colorMa[prevIdx]) / den);
         color mc = (ang > InpColorMaAngle) ? clrLimeGreen : ((ang < -InpColorMaAngle) ? clrTomato : clrSilver);
         DrawTrendSeg(g_prefix + "MA_" + IntegerToString(i), time[i-1], colorMa[i-1], time[i], colorMa[i], mc, 2, STYLE_SOLID);
      }
      if(InpShowTrendFollower)
         DrawTrendSeg(g_prefix + "RF_" + IntegerToString(i), time[i-1], rfArr[i-1], time[i], rfArr[i], clrDodgerBlue, 1, STYLE_DOT);
   }
   for(int k = 0; k < qTdCnt; k++)
   {
      int idx = qTdBar[k];
      int v   = qTdVal[k];
      bool up = qTdUp[k];
      string nm = g_prefix + (up ? "TDU_" : "TDD_") + IntegerToString(idx);
      double py = up ? (high[idx] + atr14[idx] * 0.25) : (low[idx] - atr14[idx] * 0.25);
      ObjectCreate(0, nm, OBJ_TEXT, 0, time[idx], py);
      ObjectSetString(0, nm, OBJPROP_TEXT, IntegerToString(v));
      ObjectSetInteger(0, nm, OBJPROP_COLOR, up ? (v == 9 ? clrRed : clrOrange) : (v == 9 ? clrLime : clrAqua));
      ObjectSetInteger(0, nm, OBJPROP_FONTSIZE, 8);
   }
   for(int k = 0; k < qArrCnt; k++)
      DrawArrowObj(g_prefix + "ARR_" + IntegerToString(qArrBar[k]), time[qArrBar[k]], qArrPx[k], qArrBuy[k]);
   for(int k = 0; k < qTrCnt; k++)
      DrawTrendSeg(g_prefix + "TR_" + IntegerToString(qTrBar[k]),
                   qTrT1[k], qTrP1[k], qTrT2[k], qTrP2[k],
                   (qTrWin[k] ? clrLime : clrRed), 1, STYLE_DASH);

   // Draw active boxes & pivot lines
   if(InpShowSrZones)
   {
      int dCnt = 0;
      for(int z = ArraySize(demandBoxes) - 1; z >= 0 && dCnt < 5; z--)
         if(demandBoxes[z].active)
         {
            DrawRect(g_prefix + "DEM_" + IntegerToString(dCnt), demandBoxes[z].tStart,
                     demandBoxes[z].top, time[n-1], demandBoxes[z].bottom, InpDemandColor, true);
            dCnt++;
         }
      int sCnt = 0;
      for(int z = ArraySize(supplyBoxes) - 1; z >= 0 && sCnt < 5; z--)
         if(supplyBoxes[z].active)
         {
            DrawRect(g_prefix + "SUP_" + IntegerToString(sCnt), supplyBoxes[z].tStart,
                     supplyBoxes[z].top, time[n-1], supplyBoxes[z].bottom, InpSupplyColor, true);
            sCnt++;
         }
   }
   if(InpShowPressure)
   {
      int bCnt = 0;
      for(int k = ArraySize(bullScobs) - 1; k >= 0 && bCnt < InpShowLastScob; k--)
         if(bullScobs[k].active)
         {
            DrawRect(g_prefix + "SB_" + IntegerToString(bCnt), bullScobs[k].tStart,
                     bullScobs[k].top, time[n-1], bullScobs[k].bottom, InpBullScobColor, false);
            bCnt++;
         }
      int rCnt = 0;
      for(int k = ArraySize(bearScobs) - 1; k >= 0 && rCnt < InpShowLastScob; k--)
         if(bearScobs[k].active)
         {
            DrawRect(g_prefix + "SR_" + IntegerToString(rCnt), bearScobs[k].tStart,
                     bearScobs[k].top, time[n-1], bearScobs[k].bottom, InpBearScobColor, false);
            rCnt++;
         }
   }
   if(InpShowChartSrLines)
   {
      if(latestChartSup > 0.0) DrawHLine(g_prefix + "CSUP", latestChartSup, InpSupColor, InpSrWidth, STYLE_DASH);
      if(latestChartRes > 0.0) DrawHLine(g_prefix + "CRES", latestChartRes, InpResColor, InpSrWidth, STYLE_DASH);
   }
   if(InpShowPivotLines)
   {
      datetime nowClose = time[n-1] + chartBarSec;
      double s1 = GetLastMtfLevel(mtf1, nowClose, true), r1 = GetLastMtfLevel(mtf1, nowClose, false);
      double s2 = GetLastMtfLevel(mtf2, nowClose, true), r2 = GetLastMtfLevel(mtf2, nowClose, false);
      double s3 = GetLastMtfLevel(mtf3, nowClose, true), r3 = GetLastMtfLevel(mtf3, nowClose, false);
      if(s1 > 0.0) DrawHLine(g_prefix + "M1S", s1, clrDeepSkyBlue, InpPivotLineWidth, STYLE_SOLID);
      if(r1 > 0.0) DrawHLine(g_prefix + "M1R", r1, clrDeepSkyBlue, InpPivotLineWidth, STYLE_SOLID);
      if(s2 > 0.0) DrawHLine(g_prefix + "M2S", s2, clrDodgerBlue,  InpPivotLineWidth, STYLE_SOLID);
      if(r2 > 0.0) DrawHLine(g_prefix + "M2R", r2, clrDodgerBlue,  InpPivotLineWidth, STYLE_SOLID);
      if(s3 > 0.0) DrawHLine(g_prefix + "M3S", s3, clrRoyalBlue,   InpPivotLineWidth, STYLE_SOLID);
      if(r3 > 0.0) DrawHLine(g_prefix + "M3R", r3, clrRoyalBlue,   InpPivotLineWidth, STYLE_SOLID);
   }
   if(!activeTrade.done && InpShowHitLines)
   {
      DrawTrendSeg(g_prefix + "ACT_E",  activeTrade.entryTime, activeTrade.entry, time[n-1], activeTrade.entry, clrWhite, 1, STYLE_DOT);
      DrawTrendSeg(g_prefix + "ACT_SL", activeTrade.entryTime, activeTrade.sl,    time[n-1], activeTrade.sl,    clrRed,   2, STYLE_SOLID);
      DrawTrendSeg(g_prefix + "ACT_TP", activeTrade.entryTime, activeTrade.tp,    time[n-1], activeTrade.tp,    clrLime,  2, STYLE_SOLID);
   }

   // TradingView-style orange RETEST WAIT callout box + dashed retest level line on chart
   if(hasPending && InpShowRetestBox && pendSigBar >= 0 && pendSigBar < n)
   {
      int rtBarsWaited = MathMax(0, (n - 1) - pendSigBar);
      string dirWord   = (pendDir == 1) ? "BUY" : "SELL";
      string condParts = "";
      if(InpUseZoneRetest) condParts += " / S/R zone";
      if(InpUseMtfRetest)  condParts += " / MTF S/R touch";
      if(condParts == "")  condParts  = " / Candle touch";

      g_rtActive      = true;
      g_rtDir         = pendDir;
      g_rtAnchorTime  = time[pendSigBar];
      double padAtr   = (atr14[pendSigBar] > 0.0) ? atr14[pendSigBar] * 0.40 : minFloor * 20.0;
      g_rtAnchorPrice = (pendDir == -1) ? (high[pendSigBar] + padAtr) : (low[pendSigBar] - padAtr);
      g_rtTitle       = dirWord + " - RETEST WAIT (" + IntegerToString(rtBarsWaited) + "/" +
                        IntegerToString(InpRetestMaxBars) + ")";
      g_rtSub         = DoubleToString(pendEntry, _Digits) + condParts + " par confirm";

      color rtLineCol = C'232,146,24';
      DrawTrendSeg(g_prefix + "RT_LVL", time[pendSigBar], pendSigLvl, time[n-1], pendSigLvl,
                   rtLineCol, 1, STYLE_DASH);
      DrawTrendSeg(g_prefix + "RT_ENT", time[pendSigBar], pendEntry,  time[n-1], pendEntry,
                   clrGold, 1, STYLE_DOT);
      UpdateRetestCalloutPos();
   }
   else
   {
      g_rtActive = false;
      g_rtAnchorTime = 0;
      DeleteRetestCallout();
   }

   if(InpShowDashboard)
   {
      int totN = totW + totL + totB;
      double totPct = (totN > 0) ? (100.0 * totW / totN) : 0.0;
      double dayPct = (dayT > 0) ? (100.0 * dayW / dayT) : 0.0;
      int dispBars = (histBarsCount > 0) ? histBarsCount : n;
      double daysCov = (firstHistTime > 0) ? ((double)(time[n - 1] - firstHistTime) / 86400.0)
                                           : ((double)(time[n - 1] - time[0]) / 86400.0);
      int dispDays = (int)MathRound(daysCov);
      if(dispDays < 1) dispDays = 1;

      MqlDateTime dpNow;
      TimeToStruct(time[n - 1] + tzResSec, dpNow);
      string dayHdr = "TODAY (" + StringFormat("%02d", dpNow.day) + " " + MonthAbbr(dpNow.mon) + ")";
      string modeLbl = (InpSigMode == SIG_EASY) ? "EASY" : ((InpSigMode == SIG_STRICT) ? "STRICT" : "NORMAL");
      string topTitle = "AMB (" + modeLbl + ")";

      string statusTxt = !lastSessOk ? "SESSION CLOSED"
                       : hasPending  ? ("WAIT RETEST " + IntegerToString(n - 1 - pendSigBar) + "/" + IntegerToString(InpRetestMaxBars))
                       : !activeTrade.done ? "TRADE ACTIVE" : "READY - NEW SIGNAL";
      color statusCol = !lastSessOk ? clrTomato : (hasPending ? clrGold : (!activeTrade.done ? clrAqua : clrLime));

      string macdRight = !InpUseMacdFilter ? "OFF"
                       : (lastMacdOkL ? ("BUY OK (" + (lastMacdHist >= 0 ? "+" : "") + DoubleToString(lastMacdHist, 2) + ")")
                       : (lastMacdOkS ? ("SELL OK (" + (lastMacdHist >= 0 ? "+" : "") + DoubleToString(lastMacdHist, 2) + ")")
                       : "X FAIL"));
      color macdCol = !InpUseMacdFilter ? clrSilver : ((lastMacdOkL || lastMacdOkS) ? clrLime : clrTomato);

      int fSz = MathMax(7, InpTblFontSize);
      int cardW = 248;
      int hdrH = 22;
      int barH = 19;
      int rowH = 17;
      int cardH = hdrH + 9 * rowH + barH + rowH + barH + rowH + barH + 3 * rowH + rowH + 8;

      int chartW = (int)ChartGetInteger(0, CHART_WIDTH_IN_PIXELS, 0);
      int chartH = (int)ChartGetInteger(0, CHART_HEIGHT_IN_PIXELS, 0);
      int cardX = 12;
      int cardY = 22;
      if(InpTblCorner == CORNER_RIGHT_UPPER && chartW > cardW + 20) cardX = chartW - cardW - 14;
      if(InpTblCorner == CORNER_RIGHT_LOWER && chartW > cardW + 20) cardX = chartW - cardW - 14;
      if((InpTblCorner == CORNER_LEFT_LOWER || InpTblCorner == CORNER_RIGHT_LOWER) && chartH > cardH + 30)
         cardY = chartH - cardH - 20;

      color bgDark   = C'22,25,34';
      color bgBorder = C'58,66,84';
      color hdrBlue  = C'37,99,235';
      color hdrPurp  = C'124,58,237';
      color sepCol   = C'44,50,65';
      color okGreen  = C'52,211,153';
      color badRed   = C'248,113,113';
      color limeCol  = C'163,230,53';

      DrawDashBox(g_prefix + "CARD_BG", cardX, cardY, cardW, cardH, bgDark, bgBorder, 10);
      int cy = cardY;

      // Top blue header bar
      DrawDashBar("HDR", cardX, cardW, cy, hdrH, hdrBlue, topTitle, fSz);
      cy += hdrH + 3;

      string bsTxt = DoubleToString(lastBuyPct, 0) + "% / " + DoubleToString(100.0 - lastBuyPct, 0) + "%";
      color bsCol = (lastBuyPct >= 60.0) ? limeCol : ((lastBuyPct <= 40.0) ? badRed : clrGold);
      DrawDashRow("BS", cardX, cardW, cy, "Buy/Sell", bsTxt, bsCol, fSz); cy += rowH;

      string volTxt = FmtVolShort(lastVolNow) + " / " + FmtVolShort(lastVolMin) + "-" + FmtVolShort(lastVolMax);
      DrawDashRow("VL", cardX, cardW, cy, "Vol Now", volTxt, clrWhite, fSz); cy += rowH;

      DrawDashRow("F1", cardX, cardW, cy, "1. Body",
                  (lastStrong ? "OK " : "X ") + DoubleToString(lastBodyPct, 0) + "%",
                  lastStrong ? okGreen : badRed, fSz); cy += rowH;

      DrawDashRow("F2", cardX, cardW, cy, "2. Press",
                  (lastPressOk ? "OK (>=" : "X (>=") + DoubleToString(effPressure, 0) + "%)",
                  lastPressOk ? okGreen : badRed, fSz); cy += rowH;

      DrawDashRow("F3", cardX, cardW, cy, "3. Vol Rng",
                  lastVolOk ? "OK" : "X", lastVolOk ? okGreen : badRed, fSz); cy += rowH;

      DrawDashRow("F4", cardX, cardW, cy, "4. Trend",
                  lastTrendOk ? "OK" : "X", lastTrendOk ? okGreen : badRed, fSz); cy += rowH;

      string sessTxt = !InpUseSession ? "24H" : (lastSessOk ? ("OK " + InpSessionStr) : "X CLOSED");
      DrawDashRow("F5", cardX, cardW, cy, "5. Sess", sessTxt,
                  (!InpUseSession || lastSessOk) ? okGreen : badRed, fSz); cy += rowH;

      DrawDashRow("F6", cardX, cardW, cy, "6. MACD", macdRight, macdCol, fSz); cy += rowH;

      DrawDashRow("ST", cardX, cardW, cy, "Status", statusTxt, statusCol, fSz); cy += rowH + 1;

      // TODAY purple section
      DrawDashBar("TDY", cardX, cardW, cy, barH, hdrPurp, dayHdr, fSz - 1);
      cy += barH + 3;
      string tdyTxt = IntegerToString(dayW) + "/" + IntegerToString(dayL) + "/" + IntegerToString(dayB) +
                      " (" + DoubleToString(dayPct, 0) + "%)";
      DrawDashRow("TD", cardX, cardW, cy, "W/L/B", tdyTxt, dayPct >= 50.0 ? limeCol : clrGold, fSz); cy += rowH;

      // TOTAL (ALL) purple section
      DrawDashBar("TOT", cardX, cardW, cy, barH, hdrPurp, "TOTAL (ALL)", fSz - 1);
      cy += barH + 3;
      string totTxt = IntegerToString(totW) + "/" + IntegerToString(totL) + "/" + IntegerToString(totB) +
                      " (" + DoubleToString(totPct, 0) + "%)";
      DrawDashRow("TT", cardX, cardW, cy, "W/L/B", totTxt, totPct >= 50.0 ? limeCol : clrGold, fSz); cy += rowH;

      // PNL ($) D / W / M purple section
      DrawDashBar("PNL", cardX, cardW, cy, barH, hdrPurp, "PNL ($) D / W / M", fSz - 1);
      cy += barH + 3;
      DrawDashRow("PD", cardX, cardW, cy, "DAY", FmtSignedUsd(dayPnl) + " | T:" + IntegerToString(dayT),
                  dayPnl >= 0.0 ? limeCol : badRed, fSz); cy += rowH;
      DrawDashRow("PW", cardX, cardW, cy, "WK",  FmtSignedUsd(weekPnl) + " | T:" + IntegerToString(wkT),
                  weekPnl >= 0.0 ? limeCol : badRed, fSz); cy += rowH;
      DrawDashRow("PM", cardX, cardW, cy, "MO",  FmtSignedUsd(monthPnl) + " | T:" + IntegerToString(moT),
                  monthPnl >= 0.0 ? limeCol : badRed, fSz); cy += rowH;

      // Subtle footer divider + RSIx/EMAx & bars/days (e.g. 2880b/10d)
      DrawDashBox(g_prefix + "SEP", cardX + 6, cy - 1, cardW - 12, 1, sepCol, sepCol, 11);
      string footL = "RSIx:" + IntegerToString(rsiExits) + " EMAx:" + IntegerToString(emaExits);
      string footR = IntegerToString(dispBars) + "b/" + IntegerToString(dispDays) + "d";
      DrawDashText(g_prefix + "FL", cardX + 9, cy + 2, footL, C'148,163,184', fSz - 1,
                   ANCHOR_LEFT_UPPER, false, 12);
      DrawDashText(g_prefix + "FR", cardX + cardW - 9, cy + 2, footR, clrGold, fSz - 1,
                   ANCHOR_RIGHT_UPPER, true, 12);
   }

   ChartRedraw(0);
}
//+------------------------------------------------------------------+
`;

  return sanitizeMultilineAscii(code);
}

export function downloadAmbEaTxt(
  cfg: AmbiConfig,
  meta: { pairLabel: string; timeframeLabel?: string }
): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const safePair = sanitizeAscii(meta.pairLabel || 'XAUUSD');
  const safeTf = sanitizeAscii(meta.timeframeLabel || '5m');
  const eaSource = buildAmbMql5EaSource(cfg, safePair);

  const header = [
    '/*',
    '  AMB (M1 AMB ZONA PIVOT V2.5) - ALL-IN-ONE MQL5 EXPERT ADVISOR (INDICATOR + AUTO-TRADE EA)',
    `  Pair: ${safePair} | Chart TF: ${safeTf} | Exported: ${dateStr}`,
    '  IMPORTANT - INSTALL IN EXPERTS FOLDER (NOT Indicators):',
    '  1. Open MT5 -> File -> Open Data Folder -> MQL5 -> Experts',
    '  2. Create new file: AMB_M1_Zona_Pivot_EA.mq5',
    '  3. Copy ALL text from this .txt file, paste inside MetaEditor, press F7 to Compile',
    '  4. Enable "Algo Trading" in MT5 top toolbar and attach to your chart timeframe',
    '  5. Exact saved AMB parameters are already embedded in input defaults below.',
    '*/',
    '',
  ].join('\n');

  const blob = new Blob([header + eaSource], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFilePair = safePair.replace(/[^A-Za-z0-9_-]/g, '');
  a.href = url;
  a.download = `AMB_EA_AutoTrade_${safeFilePair || 'XAUUSD'}_${dateStr}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
