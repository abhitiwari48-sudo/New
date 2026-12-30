import type { M1AmbZonaConfig } from '../types/trading';

function sanitizeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ');
}

function sanitizeMultilineAscii(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/[^\x20-\x7E\n]/g, ' ');
}

function mqlBool(v: boolean): string {
  return v ? 'true' : 'false';
}

function num(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '0';
  return Number.isInteger(v) ? String(v) : v.toFixed(digits).replace(/\.?0+$/, '');
}

function sigModeEnum(mode: M1AmbZonaConfig['sigMode']): string {
  if (mode === 'NORMAL') return 'SIG_NORMAL';
  if (mode === 'STRICT') return 'SIG_STRICT';
  return 'SIG_EASY';
}

function slMethodEnum(m: M1AmbZonaConfig['slMethod']): string {
  if (m === 'ATR') return 'SL_ATR';
  if (m === 'Signal Candle') return 'SL_SIGNAL_CANDLE';
  return 'SL_MANUAL_DIST';
}

function tpMethodEnum(m: M1AmbZonaConfig['tpMethod']): string {
  return m === 'RR Multiple' ? 'TP_RR_MULT' : 'TP_MANUAL_DIST';
}

function tblPosEnum(pos: M1AmbZonaConfig['tblPosIn']): string {
  switch (pos) {
    case 'Top Left':
      return 'CORNER_LEFT_UPPER';
    case 'Bottom Right':
      return 'CORNER_RIGHT_LOWER';
    case 'Bottom Left':
      return 'CORNER_LEFT_LOWER';
    case 'Top Right':
    default:
      return 'CORNER_RIGHT_UPPER';
  }
}

/**
 * Generates a complete, single-file MQL5 Expert Advisor (AMB20_ScalpPro_V64_EA.mq5)
 * matching AMB-2.0 (computeM1AmbZonaPivot) 1:1 with the exact currently saved
 * panel settings (M1AmbZonaConfig), built-in CTrade auto-trading, styled dashboard
 * card, and full 10-day auto-expanding candle history.
 */
export function buildAmbZonaEaSource(cfg: M1AmbZonaConfig, pairLabel = 'XAUUSD'): string {
  const safePair = sanitizeAscii(pairLabel);

  const code = `//+------------------------------------------------------------------+
//|                                     AMB20_ScalpPro_V64_EA.mq5    |
//|   ALL-IN-ONE AMB-2.0 (MACD SCALP PRO V6.4) + Built-In EA         |
//|   Built from exact saved panel settings for: ${safePair.padEnd(20)}|
//|   IMPORTANT: Save in MQL5\\Experts\\ (NOT Indicators!), press F7,  |
//|   enable Algo Trading in MT5, and attach to your chart TF.       |
//+------------------------------------------------------------------+
#property copyright "Ark Algo"
#property version   "6.40"
#property strict

#include <Trade\\Trade.mqh>

//--- Enums
enum ENUM_A2_SIG_MODE  { SIG_EASY = 0, SIG_NORMAL = 1, SIG_STRICT = 2 };
enum ENUM_A2_SL_METHOD { SL_MANUAL_DIST = 0, SL_ATR = 1, SL_SIGNAL_CANDLE = 2 };
enum ENUM_A2_TP_METHOD { TP_MANUAL_DIST = 0, TP_RR_MULT = 1 };
enum ENUM_A2_TRIGGER   { TRIG_WICK = 0, TRIG_CLOSE = 1 };

//--- Built-In Auto-Trade EA Settings
input group "=== AUTO-TRADE EA SETTINGS ==="
input bool   InpEnableAutoTrade   = true;              // Master Auto-Trade ON/OFF
input double InpLotSize           = 0.01;              // Live trade lot size
input long   InpMagicNumber       = 20261228;          // Unique EA magic number (AMB-2.0)
input int    InpMaxSpreadPoints   = 80;                // Max spread in points (0 = OFF)
input int    InpSlippagePoints    = 30;                // Max slippage deviation in points
input bool   InpSingleTradePerSym = true;              // Block 2nd open trade on same symbol
input bool   InpFillRelativeSLTP  = true;              // Anchor SL/TP distance to live fill price
input string InpOrderComment      = "AMB-2.0 EA V6.4"; // MT5 trade comment
input int    InpHistDays          = 10;                // Dashboard & history window (days)
input int    InpHistoryBars       = 3500;              // Minimum bars (auto-expands for 10+ days)

//--- Daily Profit/Loss Target & Trading Session Guard
input group "=== DAILY TARGET & SESSION GUARD ==="
input double InpDailyProfitTarget = 50.0;              // Daily Profit Target ($) -> stop until next day (0 = OFF)
input double InpDailyLossLimit    = 15.0;              // Daily Loss Limit ($) -> stop until next day (0 = OFF)
input bool   InpCloseOnTargetHit  = true;              // Close open trade immediately when daily target hits
input bool   InpUseTradeSession   = true;              // Only take new trades inside daily time window
input int    InpSessStartHHMM     = 700;               // Daily Start Time (0700 = 7:00 AM)
input int    InpSessEndHHMM       = 1830;              // Daily End Time (1830 = 6:30 PM)
input bool   InpUseIstTime        = true;              // True = IST (UTC+5:30), False = Broker server time

//--- Saved Inputs: General
input group "=== GENERAL ==="
input bool   InpShowOb            = ${mqlBool(cfg.showOb)};
input bool   InpShowDashboard     = ${mqlBool(cfg.showDashboard)};

//--- Saved Inputs: Strategy Filters (V6.4)
input group "=== STRATEGY FILTERS (V6.4) ==="
input bool   InpUseEma9Mom        = ${mqlBool(cfg.useEma9Mom)};
input bool   InpUseEmaStruct      = ${mqlBool(cfg.useEmaStruct)};
input bool   InpUseVwapDi         = ${mqlBool(cfg.useVwapDi)};
input bool   InpUseFastMacd       = ${mqlBool(cfg.useFastMacd)};
input bool   InpUseRsiZone        = ${mqlBool(cfg.useRsiZone)};
input bool   InpUseObFilter       = ${mqlBool(cfg.useObFilter)};
input int    InpMinScore          = ${Math.max(1, Math.min(5, Math.round(cfg.minScore)))};
input double InpRsiBuyMin         = ${num(cfg.rsiBuyMin, 2)};
input double InpRsiBuyMax         = ${num(cfg.rsiBuyMax, 2)};

//--- Saved Inputs: Range Climax & Rejection Filter (V6.4)
input group "=== RANGE CLIMAX & REJECTION ==="
input bool   InpUseVolClimaxBuy   = ${mqlBool(cfg.useVolClimaxBuy)};
input bool   InpUseVolClimaxSell  = ${mqlBool(cfg.useVolClimaxSell)};
input double InpVolClimaxMult     = ${num(cfg.volClimaxMult, 2)};
input double InpRangeClimaxMult   = ${num(cfg.rangeClimaxMult, 2)};
input int    InpClimaxMinScoreNm  = ${Math.max(0, Math.min(4, Math.round(cfg.climaxMinScoreNm)))};
input double InpRejectWickPct     = ${num(cfg.rejectWickPct, 2)};

//--- Saved Inputs: Signal
input group "=== SIGNAL ==="
input ENUM_A2_SIG_MODE InpSigMode = ${sigModeEnum(cfg.sigMode)};
input bool   InpUseVolumeFilter   = ${mqlBool(cfg.useVolumeFilter)};
input int    InpCooldownBars      = ${Math.max(0, Math.round(cfg.cooldownBars))};

//--- Saved Inputs: SL / TP & Trailing Breakeven
input group "=== SL / TP & TRAILING BE ==="
input ENUM_A2_TRIGGER   InpSlTrig   = ${cfg.slTrigger === 'Close' ? 'TRIG_CLOSE' : 'TRIG_WICK'};
input ENUM_A2_SL_METHOD InpSlMethod = ${slMethodEnum(cfg.slMethod)};
input double InpSlManualUsd       = ${num(cfg.slManual, 2)};
input int    InpSlAtrLen          = ${Math.max(1, Math.round(cfg.slAtrLen))};
input double InpSlAtrMult         = ${num(cfg.slAtrMult, 2)};
input double InpSlBufferMult      = ${num(cfg.slBufferMult, 2)};
input ENUM_A2_TP_METHOD InpTpMethod = ${tpMethodEnum(cfg.tpMethod)};
input double InpTpRr              = ${num(cfg.tpRr, 2)};
input double InpTpManualUsd       = ${num(cfg.tpManual, 2)};
input bool   InpUseBe             = ${mqlBool(cfg.useBe)};
input double InpBeTriggerUsd      = ${num(cfg.beTriggerUsd, 2)};
input double InpBeTrailUsd        = ${num(cfg.beTrailUsd, 2)};

//--- Saved Inputs: EMA Exit
input group "=== EMA EXIT ==="
input bool   InpUseEmaExit        = ${mqlBool(cfg.useEmaExit)};
input bool   InpUseEma9Exit       = ${mqlBool(cfg.useEma9Exit)};
input bool   InpUseEma3Exit       = ${mqlBool(cfg.useEma3Exit)};
input int    InpEmaExitMinBars    = ${Math.max(0, Math.round(cfg.emaExitMinBars))};

//--- Saved Inputs: PnL / Dashboard / Alerts
input group "=== PNL / DASHBOARD / ALERTS ==="
input double InpDollarPer1        = ${num(cfg.dollarPer1, 2)};
input double InpRefLotSize        = 0.01;              // Reference lot for USD distance rules
input ENUM_BASE_CORNER InpTblCorner = ${tblPosEnum(cfg.tblPosIn)};
input int    InpTblFontSize       = 8;
input int    InpFallbackSrvUtcMin = 120;               // Fallback broker UTC offset (min)
input bool   InpShowHitLines      = true;
input bool   InpEnableAlerts      = true;
input bool   InpEnablePush        = false;

//--- Structures
struct SObBox
{
   bool     isDemand;
   double   top;
   double   bottom;
   datetime tStart;
   datetime tEnd;
   int      volPct;
};

struct STrade
{
   int      dir;       // 1 = BUY, -1 = SELL
   double   entry;
   double   initialSl;
   double   sl;
   double   tp;
   double   bestPx;
   int      entryBar;
   datetime entryTime;
   bool     done;
   bool     beDone;
   string   entryTag;
};

//--- Globals
CTrade   g_trade;
string   g_prefix         = "AMB20_EA_";
datetime g_lastBarTime    = 0;
datetime g_lastTradeBar   = 0;
datetime g_lastAlertBar   = 0;
bool     g_firstRunDone   = false;
double   g_liveBestPx     = 0.0;
ulong    g_liveBestTicket = 0;
int      g_dailyLockedDay = -1;
string   g_dailyLockMode  = "";
double   g_lastDailyPnl   = 0.0;

int OnInit()
{
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(_Symbol);
   g_lastBarTime    = 0;
   g_firstRunDone   = false;
   g_liveBestTicket = 0;
   g_liveBestPx     = 0.0;
   g_dailyLockedDay = -1;
   g_dailyLockMode  = "";
   Print("AMB-2.0 (V6.4) All-in-One EA initialized on ", _Symbol, " | AutoTrade=",
         (InpEnableAutoTrade ? "ON" : "OFF"), " | Lot=", DoubleToString(InpLotSize, 2),
         " | Target +$", DoubleToString(InpDailyProfitTarget, 0),
         " / -$", DoubleToString(InpDailyLossLimit, 0),
         " | Time ", StringFormat("%04d", InpSessStartHHMM), "-", StringFormat("%04d", InpSessEndHHMM),
         (InpUseIstTime ? " IST" : " SRV"));
   RunAmb2Engine(false);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   ObjectsDeleteAll(0, g_prefix);
   ChartRedraw(0);
}

void OnTick()
{
   // 1. Check Daily Profit ($50) / Loss ($15) target immediately on every tick
   CheckDailyTargetsAndLock();

   // 2. Real-time tick-level Trailing Breakeven protection
   ManageLiveBeOnTick();

   // 3. Heavy indicator + entry + bar-close exit scan on new bar only
   datetime curBar = iTime(_Symbol, _Period, 0);
   if(curBar > 0 && curBar != g_lastBarTime)
   {
      bool allowLiveTrade = g_firstRunDone;
      g_lastBarTime  = curBar;
      g_firstRunDone = true;
      RunAmb2Engine(allowLiveTrade);
   }
}

bool IsValidNum(double v)
{
   return (v != EMPTY_VALUE && MathIsValidNumber(v));
}

double GetMinTick()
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

int GetGuardShiftSec()
{
   if(!InpUseIstTime) return 0;
   int srvMin = GetServerUtcOffsetMin();
   return (330 - srvMin) * 60; // Shift broker server time -> IST (UTC+5:30)
}

int GetGuardDayKey(datetime serverTime)
{
   MqlDateTime dt;
   TimeToStruct(serverTime + GetGuardShiftSec(), dt);
   return dt.year * 10000 + dt.mon * 100 + dt.day;
}

datetime GetGuardDayStartServer(datetime serverTime)
{
   int shiftSec = GetGuardShiftSec();
   MqlDateTime dt;
   TimeToStruct(serverTime + shiftSec, dt);
   dt.hour = 0; dt.min = 0; dt.sec = 0;
   datetime istMidnight = StructToTime(dt);
   return istMidnight - shiftSec;
}

bool IsInsideTradeSession(datetime serverTime)
{
   if(!InpUseTradeSession) return true;
   MqlDateTime dt;
   TimeToStruct(serverTime + GetGuardShiftSec(), dt);
   int hhmm = dt.hour * 100 + dt.min;
   if(InpSessStartHHMM <= InpSessEndHHMM)
      return (hhmm >= InpSessStartHHMM && hhmm <= InpSessEndHHMM);
   return (hhmm >= InpSessStartHHMM || hhmm <= InpSessEndHHMM);
}

double CalcRealDailyPnl(datetime serverTime)
{
   double total = 0.0;
   datetime dayStartSrv = GetGuardDayStartServer(serverTime);
   if(HistorySelect(dayStartSrv, serverTime + 60))
   {
      int deals = HistoryDealsTotal();
      for(int i = 0; i < deals; i++)
      {
         ulong dTicket = HistoryDealGetTicket(i);
         if(dTicket == 0) continue;
         if(HistoryDealGetString(dTicket, DEAL_SYMBOL) != _Symbol) continue;
         if(HistoryDealGetInteger(dTicket, DEAL_MAGIC) != InpMagicNumber) continue;
         long entryKind = HistoryDealGetInteger(dTicket, DEAL_ENTRY);
         if(entryKind == DEAL_ENTRY_OUT || entryKind == DEAL_ENTRY_INOUT || entryKind == DEAL_ENTRY_OUT_BY)
         {
            total += HistoryDealGetDouble(dTicket, DEAL_PROFIT);
            total += HistoryDealGetDouble(dTicket, DEAL_SWAP);
            total += HistoryDealGetDouble(dTicket, DEAL_COMMISSION);
         }
      }
   }
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong pTicket = PositionGetTicket(i);
      if(pTicket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
      {
         total += PositionGetDouble(POSITION_PROFIT);
         total += PositionGetDouble(POSITION_SWAP);
      }
   }
   return total;
}

void CloseAllEaPositions(string reasonTag)
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol ||
         PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      if(g_trade.PositionClose(ticket))
         Print("AMB-2.0 EA: Closed #", ticket, " due to ", reasonTag);
      else
         Print("AMB-2.0 EA: Close failed #", ticket, " rc=", g_trade.ResultRetcode());
   }
}

bool CheckDailyTargetsAndLock()
{
   datetime nowSrv = TimeCurrent();
   int todayKey = GetGuardDayKey(nowSrv);
   if(g_dailyLockedDay != -1 && g_dailyLockedDay != todayKey)
   {
      g_dailyLockedDay = -1;
      g_dailyLockMode  = "";
      Print("AMB-2.0 EA: New day detected - daily target lock reset.");
   }
   double dailyPnl = CalcRealDailyPnl(nowSrv);
   g_lastDailyPnl  = dailyPnl;

   if(g_dailyLockedDay == todayKey) return true;

   if(InpDailyProfitTarget > 0.0 && dailyPnl >= InpDailyProfitTarget)
   {
      g_dailyLockedDay = todayKey;
      g_dailyLockMode  = "PROFIT";
      if(InpCloseOnTargetHit) CloseAllEaPositions("DAILY PROFIT TARGET HIT");
      EmitAlert("DAILY PROFIT TARGET HIT ($" + DoubleToString(dailyPnl, 2) + ") - STOPPED UNTIL TOMORROW 07:00", nowSrv);
      return true;
   }
   if(InpDailyLossLimit > 0.0 && dailyPnl <= -InpDailyLossLimit)
   {
      g_dailyLockedDay = todayKey;
      g_dailyLockMode  = "LOSS";
      if(InpCloseOnTargetHit) CloseAllEaPositions("DAILY LOSS LIMIT HIT");
      EmitAlert("DAILY LOSS LIMIT HIT ($" + DoubleToString(dailyPnl, 2) + ") - STOPPED UNTIL TOMORROW 07:00", nowSrv);
      return true;
   }
   return false;
}

void EmitAlert(string msg, datetime barTime)
{
   if(barTime <= g_lastAlertBar) return;
   g_lastAlertBar = barTime;
   Print("AMB-2.0 EA ", _Symbol, ": ", msg);
   if(InpEnableAlerts) Alert("AMB-2.0 EA ", _Symbol, ": ", msg);
   if(InpEnablePush)   SendNotification("AMB-2.0 EA " + _Symbol + ": " + msg);
}

void OpenEaTrade(int dir, double refEntry, double refSl, double refTp,
                 string tag, datetime barTime)
{
   if(!InpEnableAutoTrade) return;
   if(barTime <= g_lastTradeBar) return;
   if(CheckDailyTargetsAndLock())
   {
      Print("AMB-2.0 EA: Skipped ", tag, " - daily target locked (", g_dailyLockMode, ") until next day.");
      return;
   }
   if(!IsInsideTradeSession(TimeCurrent()))
   {
      Print("AMB-2.0 EA: Skipped ", tag, " - outside trading session (",
            StringFormat("%04d", InpSessStartHHMM), "-", StringFormat("%04d", InpSessEndHHMM),
            (InpUseIstTime ? " IST" : " SRV"), ").");
      return;
   }
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))
   {
      Print("AMB-2.0 EA: AutoTrading disabled in MT5 terminal! Enable Algo Trading button.");
      return;
   }
   if(InpSingleTradePerSym && CountOpenEaPositions() > 0)
   {
      Print("AMB-2.0 EA: Skipped ", tag, " - open position already exists on ", _Symbol);
      return;
   }

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   if(ask <= 0.0 || bid <= 0.0) return;

   double spreadPts = (ask - bid) / _Point;
   if(InpMaxSpreadPoints > 0 && spreadPts > InpMaxSpreadPoints)
   {
      Print("AMB-2.0 EA: Skipped - spread ", DoubleToString(spreadPts, 1), " > max ", InpMaxSpreadPoints);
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
   double brokerTp = (InpSlTrig == TRIG_WICK) ? tp : 0.0;
   double lots     = NormalizeLot(InpLotSize);

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(_Symbol);

   bool ok = (dir == 1)
      ? g_trade.Buy(lots, _Symbol, ask, brokerSl, brokerTp, InpOrderComment)
      : g_trade.Sell(lots, _Symbol, bid, brokerSl, brokerTp, InpOrderComment);

   if(ok)
   {
      g_lastTradeBar   = barTime;
      g_liveBestTicket = 0;
      g_liveBestPx     = fillPx;
      EmitAlert((dir == 1 ? "BUY " : "SELL ") + tag + " " + DoubleToString(lots, 2) +
                " @ " + DoubleToString(fillPx, _Digits) +
                " SL " + DoubleToString(sl, _Digits) +
                " TP " + DoubleToString(tp, _Digits), barTime);
   }
   else
   {
      Print("AMB-2.0 EA: OrderSend failed rc=", g_trade.ResultRetcode(), " ",
            g_trade.ResultRetcodeDescription());
   }
}

void ManageLiveBeOnTick()
{
   if(!InpEnableAutoTrade || !InpUseBe) return;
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

      long pType    = PositionGetInteger(POSITION_TYPE);
      double openPx = PositionGetDouble(POSITION_PRICE_OPEN);
      double curSl  = PositionGetDouble(POSITION_SL);
      double curTp  = PositionGetDouble(POSITION_TP);
      int dir       = (pType == POSITION_TYPE_BUY) ? 1 : -1;
      double curPx  = (dir == 1) ? bid : ask;

      if(g_liveBestTicket != ticket)
      {
         g_liveBestTicket = ticket;
         g_liveBestPx     = curPx;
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
            Print("AMB-2.0 EA: Trailing BE #", ticket, " SL -> ", DoubleToString(newSl, _Digits));
      }
   }
}

void ManageLiveBarCloseExits(const datetime &time[], const double &close[], int n,
                             const double &ema3[], const double &ema5[],
                             const double &ema9[], const double &ema21[])
{
   if(!InpEnableAutoTrade || n < 3) return;
   int idx = n - 2; // Just-closed confirmed bar
   int barSec = PeriodSeconds(_Period);
   if(barSec <= 0) barSec = 300;

   bool ema3Down = (ema3[idx - 1] >= ema5[idx - 1] && ema3[idx] < ema5[idx]);
   bool ema3Up   = (ema3[idx - 1] <= ema5[idx - 1] && ema3[idx] > ema5[idx]);
   bool ema9Down = (ema9[idx - 1] >= ema21[idx - 1] && ema9[idx] < ema21[idx]);
   bool ema9Up   = (ema9[idx - 1] <= ema21[idx - 1] && ema9[idx] > ema21[idx]);

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol ||
         PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      long pType        = PositionGetInteger(POSITION_TYPE);
      int dir           = (pType == POSITION_TYPE_BUY) ? 1 : -1;
      datetime openTime = (datetime)PositionGetInteger(POSITION_TIME);
      double openPx     = PositionGetDouble(POSITION_PRICE_OPEN);
      int barsIn        = (int)MathFloor((double)(time[idx] - openTime) / barSec);
      if(barsIn < 0) barsIn = 0;

      // Close-based SL/TP when InpSlTrig == TRIG_CLOSE
      if(InpSlTrig == TRIG_CLOSE)
      {
         double slDist = UsdToPriceDist(InpSlManualUsd);
         double tpDist = UsdToPriceDist(InpTpManualUsd);
         if(InpSlMethod == SL_MANUAL_DIST && InpTpMethod == TP_MANUAL_DIST)
         {
            bool slHit = (dir == 1) ? (close[idx] < openPx - slDist) : (close[idx] > openPx + slDist);
            bool tpHit = (dir == 1) ? (close[idx] >= openPx + tpDist) : (close[idx] <= openPx - tpDist);
            if(slHit || tpHit)
            {
               if(g_trade.PositionClose(ticket))
                  EmitAlert((slHit ? "SL CLOSE #" : "TP CLOSE #") + IntegerToString((long)ticket), time[idx]);
               continue;
            }
         }
      }

      if(!InpUseEmaExit || barsIn < InpEmaExitMinBars) continue;

      bool exitBull = ((InpUseEma9Exit && ema9Down) || (InpUseEma3Exit && ema3Down));
      bool exitBear = ((InpUseEma9Exit && ema9Up)   || (InpUseEma3Exit && ema3Up));
      if((dir == 1 && exitBull) || (dir == -1 && exitBear))
      {
         if(g_trade.PositionClose(ticket))
            EmitAlert("EMA EXIT #" + IntegerToString((long)ticket) + " @ " +
                      DoubleToString(close[idx], _Digits), time[idx]);
      }
   }
}

void CalcEMA(const double &src[], int length, double &out[])
{
   int n = ArraySize(src);
   ArrayResize(out, n);
   if(n == 0 || length < 1) return;
   double k = 2.0 / (length + 1.0);
   double prev = src[0];
   out[0] = prev;
   for(int i = 1; i < n; i++)
   {
      double v = IsValidNum(src[i]) ? src[i] : prev;
      prev = v * k + prev * (1.0 - k);
      out[i] = prev;
   }
}

void CalcSMA(const double &src[], int length, double &out[])
{
   int n = ArraySize(src);
   ArrayResize(out, n);
   ArrayInitialize(out, EMPTY_VALUE);
   if(n == 0 || length < 1) return;
   double sum = 0.0;
   for(int i = 0; i < n; i++)
   {
      double v = IsValidNum(src[i]) ? src[i] : 0.0;
      sum += v;
      if(i >= length)
      {
         double old = IsValidNum(src[i - length]) ? src[i - length] : 0.0;
         sum -= old;
      }
      if(i >= length - 1) out[i] = sum / length;
   }
}

void CalcRMA(const double &src[], int length, double &out[])
{
   int n = ArraySize(src);
   ArrayResize(out, n);
   ArrayInitialize(out, EMPTY_VALUE);
   if(n == 0 || length < 1) return;
   double alpha = 1.0 / length;
   double sum = 0.0, prev = 0.0;
   bool seeded = false;
   for(int i = 0; i < n; i++)
   {
      double v = IsValidNum(src[i]) ? src[i] : 0.0;
      if(!seeded)
      {
         sum += v;
         if(i == length - 1)
         {
            prev = sum / length;
            out[i] = prev;
            seeded = true;
         }
      }
      else
      {
         prev = alpha * v + (1.0 - alpha) * prev;
         out[i] = prev;
      }
   }
}

void CalcRSI(const double &close[], int n, int length, double &out[])
{
   double gains[], losses[];
   ArrayResize(gains, n); ArrayResize(losses, n);
   ArrayInitialize(gains, 0.0); ArrayInitialize(losses, 0.0);
   for(int i = 1; i < n; i++)
   {
      double diff = close[i] - close[i - 1];
      gains[i]  = (diff > 0.0) ? diff : 0.0;
      losses[i] = (diff < 0.0) ? -diff : 0.0;
   }
   double avgG[], avgL[];
   CalcRMA(gains, length, avgG);
   CalcRMA(losses, length, avgL);
   ArrayResize(out, n);
   ArrayInitialize(out, 50.0);
   for(int i = 0; i < n; i++)
   {
      if(!IsValidNum(avgG[i]) || !IsValidNum(avgL[i])) continue;
      if(avgL[i] == 0.0) out[i] = (avgG[i] == 0.0) ? 50.0 : 100.0;
      else               out[i] = 100.0 - 100.0 / (1.0 + avgG[i] / avgL[i]);
   }
}

void CalcDMI(const double &high[], const double &low[], const double &tr[],
             int n, int length, double &plusDI[], double &minusDI[])
{
   double pDM[], mDM[];
   ArrayResize(pDM, n); ArrayResize(mDM, n);
   ArrayInitialize(pDM, 0.0); ArrayInitialize(mDM, 0.0);
   for(int i = 1; i < n; i++)
   {
      double up = high[i] - high[i - 1];
      double dn = low[i - 1] - low[i];
      pDM[i] = (up > dn && up > 0.0) ? up : 0.0;
      mDM[i] = (dn > up && dn > 0.0) ? dn : 0.0;
   }
   double trR[], pR[], mR[];
   CalcRMA(tr, length, trR);
   CalcRMA(pDM, length, pR);
   CalcRMA(mDM, length, mR);
   ArrayResize(plusDI, n); ArrayResize(minusDI, n);
   ArrayInitialize(plusDI, 0.0); ArrayInitialize(minusDI, 0.0);
   for(int i = 0; i < n; i++)
   {
      if(!IsValidNum(trR[i]) || trR[i] <= 0.0) continue;
      plusDI[i]  = IsValidNum(pR[i]) ? (100.0 * pR[i] / trR[i]) : 0.0;
      minusDI[i] = IsValidNum(mR[i]) ? (100.0 * mR[i] / trR[i]) : 0.0;
   }
}

void CalcMFI(const double &open[], const double &high[], const double &low[],
             const double &close[], const double &vols[], int n, int length, double &out[])
{
   ArrayResize(out, n);
   ArrayInitialize(out, EMPTY_VALUE);
   if(n == 0) return;
   double ohlc4[], pos[], neg[];
   ArrayResize(ohlc4, n); ArrayResize(pos, n); ArrayResize(neg, n);
   ArrayInitialize(pos, 0.0); ArrayInitialize(neg, 0.0);
   for(int i = 0; i < n; i++) ohlc4[i] = (open[i] + high[i] + low[i] + close[i]) * 0.25;
   for(int i = 1; i < n; i++)
   {
      double v = (IsValidNum(vols[i]) && vols[i] > 0.0) ? vols[i] : 0.0;
      double mf = ohlc4[i] * v;
      if(ohlc4[i] > ohlc4[i - 1])      pos[i] = mf;
      else if(ohlc4[i] < ohlc4[i - 1]) neg[i] = mf;
   }
   double pSum = 0.0, nSum = 0.0;
   for(int i = 0; i < n; i++)
   {
      pSum += pos[i];
      nSum += neg[i];
      if(i >= length)
      {
         pSum -= pos[i - length];
         nSum -= neg[i - length];
      }
      if(i >= length)
      {
         if(pSum == 0.0 && nSum == 0.0) out[i] = EMPTY_VALUE;
         else if(nSum == 0.0)           out[i] = 100.0;
         else                           out[i] = 100.0 - 100.0 / (1.0 + pSum / nSum);
      }
   }
}

void CalcSessionVWAP(const datetime &time[], const double &high[], const double &low[],
                     const double &close[], const double &vols[], int n, double &out[])
{
   ArrayResize(out, n);
   int srvSec = GetServerUtcOffsetMin() * 60;
   double cumPV = 0.0, cumV = 0.0;
   int lastDayKey = -1;
   for(int i = 0; i < n; i++)
   {
      MqlDateTime dt;
      TimeToStruct(time[i] - srvSec, dt); // UTC day reset (matches utcDayKey in app)
      int dKey = dt.year * 10000 + dt.mon * 100 + dt.day;
      if(dKey != lastDayKey)
      {
         cumPV = 0.0; cumV = 0.0; lastDayKey = dKey;
      }
      double hlc3 = (high[i] + low[i] + close[i]) / 3.0;
      double v = (IsValidNum(vols[i]) && vols[i] > 0.0) ? vols[i] : 0.0;
      cumPV += hlc3 * v;
      cumV  += v;
      out[i] = (cumV > 0.0) ? (cumPV / cumV) : hlc3;
   }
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

void RunAmb2Engine(bool allowLiveTrade)
{
   MqlRates rates[];
   ArraySetAsSeries(rates, false);
   int pSec = PeriodSeconds(_Period);
   if(pSec <= 0) pSec = 300;
   int targetDays = MathMax(10, InpHistDays);
   int barsForDays = (int)MathCeil((targetDays * 86400.0) / pSec) + 300;
   int maxBars = MathMin(20000, MathMax(InpHistoryBars, barsForDays));
   int n = CopyRates(_Symbol, _Period, 0, maxBars, rates);
   if(n < 35) return;

   datetime time[];
   double open[], high[], low[], close[], vols[], tr[];
   ArrayResize(time, n); ArrayResize(open, n); ArrayResize(high, n);
   ArrayResize(low, n); ArrayResize(close, n); ArrayResize(vols, n); ArrayResize(tr, n);
   for(int i = 0; i < n; i++)
   {
      time[i]  = rates[i].time;
      open[i]  = rates[i].open;
      high[i]  = rates[i].high;
      low[i]   = rates[i].low;
      close[i] = rates[i].close;
      vols[i]  = (double)rates[i].tick_volume;
      if(i == 0) tr[i] = high[i] - low[i];
      else
      {
         double pc = close[i - 1];
         tr[i] = MathMax(high[i] - low[i], MathMax(MathAbs(high[i] - pc), MathAbs(low[i] - pc)));
      }
   }

   double ema3[], ema5[], ema9[], ema21[], ema55[], ema12[], ema26[];
   CalcEMA(close, 3, ema3);
   CalcEMA(close, 5, ema5);
   CalcEMA(close, 9, ema9);
   CalcEMA(close, 21, ema21);
   CalcEMA(close, 55, ema55);
   CalcEMA(close, 12, ema12);
   CalcEMA(close, 26, ema26);

   double macdLine[], macdSig[], macdHist[];
   ArrayResize(macdLine, n); ArrayResize(macdHist, n);
   for(int i = 0; i < n; i++) macdLine[i] = ema12[i] - ema26[i];
   CalcEMA(macdLine, 9, macdSig);
   for(int i = 0; i < n; i++) macdHist[i] = macdLine[i] - macdSig[i];

   double sessVwap[], plusDI[], minusDI[], mfi[], rsi[], atr14[], atr50[], slAtrSeries[], volAvg[];
   CalcSessionVWAP(time, high, low, close, vols, n, sessVwap);
   CalcDMI(high, low, tr, n, 14, plusDI, minusDI);
   CalcMFI(open, high, low, close, vols, n, 14, mfi);
   CalcRSI(close, n, 14, rsi);
   CalcRMA(tr, 14, atr14);
   CalcRMA(tr, 50, atr50);
   CalcRMA(tr, MathMax(1, InpSlAtrLen), slAtrSeries);
   CalcSMA(vols, 20, volAvg);

   // Live bar-close exits for any open EA position
   if(allowLiveTrade)
      ManageLiveBarCloseExits(time, close, n, ema3, ema5, ema9, ema21);

   double mintick     = GetMinTick();
   double usdScale    = GetUsdPerPriceMove();
   double effPressure = (InpSigMode == SIG_EASY) ? 55.0 : ((InpSigMode == SIG_NORMAL) ? 65.0 : 75.0);
   double effBody     = (InpSigMode == SIG_EASY) ? 45.0 : ((InpSigMode == SIG_NORMAL) ? 55.0 : 65.0);
   datetime histCutoff = time[n - 1] - targetDays * 86400;

   int swingLen = 8;
   bool hasDemand = false, hasSupply = false;
   double demandTop = 0.0, demandBot = 0.0, supplyTop = 0.0, supplyBot = 0.0;
   SObBox obBoxes[];

   STrade activeTrade;
   activeTrade.done = true;
   int lastCloseBar = -100000;

   double dayPnl = 0.0, weekPnl = 0.0, monthPnl = 0.0;
   int    dayT = 0, dayW = 0, dayL = 0, dayB = 0;
   int    wkT = 0, wkW = 0, wkL = 0, wkB = 0;
   int    moT = 0, moW = 0, moL = 0, moB = 0;
   int    totW = 0, totL = 0, totB = 0, beExits = 0, emaExits = 0;
   int    histBarsCount = 0;
   datetime firstHistTime = 0;

   int prevDayKey = -1, prevMonthKey = -1;
   bool prevIsMonday = false;

   // Snapshots for live dashboard
   int lBuyScore = 0, lSellScore = 0;
   bool lMomOk = false, lStrOk = false, lVwapOk = false, lMacdOk = false, lRsiOk = false;
   bool lNearDem = false, lNearSup = false, lRawBuy = false, lRawSell = false;
   double lVolRatio = 0.0, lRngRatio = 0.0, lRsi = 50.0, lMacdHist = 0.0;

   ObjectsDeleteAll(0, g_prefix);

   // Draw recent EMA 9/21/55 & VWAP overlays (last 70 bars)
   int visStart = MathMax(1, n - 70);
   for(int i = visStart; i < n; i++)
   {
      DrawTrendSeg(g_prefix + "E9_" + IntegerToString(i), time[i-1], ema9[i-1], time[i], ema9[i], C'34,197,94', 1, STYLE_SOLID);
      DrawTrendSeg(g_prefix + "E21_" + IntegerToString(i), time[i-1], ema21[i-1], time[i], ema21[i], C'245,158,11', 1, STYLE_SOLID);
      DrawTrendSeg(g_prefix + "E55_" + IntegerToString(i), time[i-1], ema55[i-1], time[i], ema55[i], C'239,68,68', 1, STYLE_SOLID);
      DrawTrendSeg(g_prefix + "VW_" + IntegerToString(i), time[i-1], sessVwap[i-1], time[i], sessVwap[i], C'56,189,248', 1, STYLE_DOT);
   }

   for(int i = 0; i < n; i++)
   {
      bool isConf = (i < n - 1);
      bool inHist = (time[i] >= histCutoff);
      if(inHist)
      {
         histBarsCount++;
         if(firstHistTime == 0) firstHistTime = time[i];
      }

      MqlDateTime dts;
      TimeToStruct(time[i], dts);
      int dayKey   = dts.year * 10000 + dts.mon * 100 + dts.day;
      int monthKey = dts.year * 100 + dts.mon;
      bool isMon   = (dts.day_of_week == 1);
      if(isConf && inHist)
      {
         if(prevDayKey >= 0 && dayKey != prevDayKey)
         { dayPnl = 0.0; dayT = 0; dayW = 0; dayL = 0; dayB = 0; }
         if(isMon && !prevIsMonday)
         { weekPnl = 0.0; wkT = 0; wkW = 0; wkL = 0; wkB = 0; }
         if(prevMonthKey >= 0 && monthKey != prevMonthKey)
         { monthPnl = 0.0; moT = 0; moW = 0; moL = 0; moB = 0; }
         prevDayKey = dayKey; prevIsMonday = isMon; prevMonthKey = monthKey;
      }

      double prevEma9 = (i > 0) ? ema9[i - 1] : ema9[i];
      double atrVal   = IsValidNum(atr14[i]) ? atr14[i] : (high[i] - low[i]);
      double atr50Val = IsValidNum(atr50[i]) ? atr50[i] : atrVal;
      double slAtrVal = (IsValidNum(slAtrSeries[i]) ? slAtrSeries[i] : atrVal) * InpSlAtrMult;

      // 1. Causal Swing Pivot OB detection (swingLen = 8)
      if(i >= swingLen * 2 && isConf)
      {
         int p = i - swingLen;
         bool isPH = true, isPL = true;
         double pH = high[p], pL = low[p];
         for(int j = p - swingLen; j <= i; j++)
         {
            if(j == p) continue;
            if(high[j] >= pH) isPH = false;
            if(low[j]  <= pL) isPL = false;
            if(!isPH && !isPL) break;
         }
         if(isPL || isPH)
         {
            double vHi20 = 0.0;
            for(int j = MathMax(0, i - 19); j <= i; j++)
               if(IsValidNum(vols[j]) && vols[j] > vHi20) vHi20 = vols[j];
            int pct = (vHi20 > 0.0) ? (int)MathMin(100.0, MathRound((vols[p] / vHi20) * 100.0)) : 0;

            if(isPL)
            {
               hasDemand = true;
               demandTop = pL;
               demandBot = pL - atr50Val * 0.4;
               int sz = ArraySize(obBoxes); ArrayResize(obBoxes, sz + 1);
               obBoxes[sz].isDemand = true; obBoxes[sz].top = demandTop; obBoxes[sz].bottom = demandBot;
               obBoxes[sz].tStart = time[p]; obBoxes[sz].tEnd = time[n - 1]; obBoxes[sz].volPct = pct;
            }
            if(isPH)
            {
               hasSupply = true;
               supplyBot = pH;
               supplyTop = pH + atr50Val * 0.4;
               int sz = ArraySize(obBoxes); ArrayResize(obBoxes, sz + 1);
               obBoxes[sz].isDemand = false; obBoxes[sz].top = supplyTop; obBoxes[sz].bottom = supplyBot;
               obBoxes[sz].tStart = time[p]; obBoxes[sz].tEnd = time[n - 1]; obBoxes[sz].volPct = pct;
            }
         }
      }

      double distAtr    = atrVal * 1.5;
      bool nearDemand   = (hasDemand && low[i] <= demandTop + distAtr && high[i] >= demandBot - distAtr);
      bool nearSupply   = (hasSupply && high[i] >= supplyBot - distAtr && low[i] <= supplyTop + distAtr);
      bool obOkL        = (!InpUseObFilter || nearDemand);
      bool obOkS        = (!InpUseObFilter || nearSupply);

      // 2. Strategy Indicators & 5-Factor Score
      bool momUp      = (close[i] > ema9[i] && ema9[i] > prevEma9);
      bool momDown    = (close[i] < ema9[i] && ema9[i] < prevEma9);
      bool structUp   = (ema9[i] > ema21[i] && ema21[i] > ema55[i]);
      bool structDown = (ema9[i] < ema21[i] && ema21[i] < ema55[i]);

      bool mfiNa      = !IsValidNum(mfi[i]);
      bool vwapOkL_r  = (close[i] > sessVwap[i] && plusDI[i] > minusDI[i] && (mfiNa || mfi[i] > 50.0));
      bool vwapOkS_r  = (close[i] < sessVwap[i] && minusDI[i] > plusDI[i] && (mfiNa || mfi[i] < 50.0));
      bool macdOkL_r  = (macdHist[i] > 0.0 && macdLine[i] > macdSig[i]);
      bool macdOkS_r  = (macdHist[i] < 0.0 && macdLine[i] < macdSig[i]);
      bool rsiOkL_r   = (rsi[i] >= InpRsiBuyMin && rsi[i] <= InpRsiBuyMax);
      bool rsiOkS_r   = (rsi[i] >= 100.0 - InpRsiBuyMax && rsi[i] <= 100.0 - InpRsiBuyMin);

      bool momOkL    = (!InpUseEma9Mom   || momUp);
      bool momOkS    = (!InpUseEma9Mom   || momDown);
      bool structOkL = (!InpUseEmaStruct || structUp);
      bool structOkS = (!InpUseEmaStruct || structDown);
      bool vwapOkL   = (!InpUseVwapDi    || vwapOkL_r);
      bool vwapOkS   = (!InpUseVwapDi    || vwapOkS_r);
      bool fMacdOkL  = (!InpUseFastMacd  || macdOkL_r);
      bool fMacdOkS  = (!InpUseFastMacd  || macdOkS_r);
      bool rsiOkL    = (!InpUseRsiZone   || rsiOkL_r);
      bool rsiOkS    = (!InpUseRsiZone   || rsiOkS_r);

      int buyScore  = (momOkL ? 1 : 0) + (structOkL ? 1 : 0) + (vwapOkL ? 1 : 0) +
                      (fMacdOkL ? 1 : 0) + (rsiOkL ? 1 : 0);
      int sellScore = (momOkS ? 1 : 0) + (structOkS ? 1 : 0) + (vwapOkS ? 1 : 0) +
                      (fMacdOkS ? 1 : 0) + (rsiOkS ? 1 : 0);

      // 3. Pressure, Volume, Range Climax & Wick Rejection
      double rng      = MathMax(high[i] - low[i], mintick);
      double closePos = (close[i] - low[i]) / rng;
      double bodyPct  = (100.0 * MathAbs(close[i] - open[i])) / rng;
      bool isGreen    = (close[i] >= open[i]);
      double buyPct   = isGreen ? MathMax(50.0, 100.0 * closePos) : MathMin(50.0, 100.0 * closePos);
      double sellPct  = 100.0 - buyPct;
      bool strongBull = (close[i] > open[i] && bodyPct >= effBody && close[i] > (high[i] + low[i]) * 0.5);
      bool strongBear = (close[i] < open[i] && bodyPct >= effBody && close[i] < (high[i] + low[i]) * 0.5);

      bool volOk = (!InpUseVolumeFilter || !IsValidNum(vols[i]) ||
                    !IsValidNum(volAvg[i]) || vols[i] >= volAvg[i]);
      double volRatio   = (IsValidNum(vols[i]) && IsValidNum(volAvg[i]) && volAvg[i] > 0.0)
                          ? (vols[i] / volAvg[i]) : 0.0;
      double rangeRatio = (atrVal > 0.0) ? (rng / atrVal) : 0.0;

      bool bigMoveBuy  = (InpUseVolClimaxBuy  && (volRatio >= InpVolClimaxMult || rangeRatio >= InpRangeClimaxMult));
      bool bigMoveSell = (InpUseVolClimaxSell && (volRatio >= InpVolClimaxMult || rangeRatio >= InpRangeClimaxMult));

      int buyScoreNm  = (momOkL ? 1 : 0) + (structOkL ? 1 : 0) + (vwapOkL ? 1 : 0) + (rsiOkL ? 1 : 0);
      int sellScoreNm = (momOkS ? 1 : 0) + (structOkS ? 1 : 0) + (vwapOkS ? 1 : 0) + (rsiOkS ? 1 : 0);

      bool climaxBuy  = (bigMoveBuy  && strongBull && buyPct  >= effPressure && buyScoreNm  >= InpClimaxMinScoreNm);
      bool climaxSell = (bigMoveSell && strongBear && sellPct >= effPressure && sellScoreNm >= InpClimaxMinScoreNm);

      double upWickPct = ((high[i] - MathMax(open[i], close[i])) / rng) * 100.0;
      double loWickPct = ((MathMin(open[i], close[i]) - low[i]) / rng) * 100.0;
      bool rejectSell  = (nearSupply && bigMoveSell && upWickPct >= InpRejectWickPct && sellScoreNm >= InpClimaxMinScoreNm);
      bool rejectBuy   = (nearDemand && bigMoveBuy  && loWickPct >= InpRejectWickPct && buyScoreNm  >= InpClimaxMinScoreNm);

      bool normalBuy  = (strongBull && buyPct  >= effPressure && volOk && buyScore  >= InpMinScore && obOkL);
      bool normalSell = (strongBear && sellPct >= effPressure && volOk && sellScore >= InpMinScore && obOkS);
      bool rawBuy     = (normalBuy  || (climaxBuy  && obOkL) || (rejectBuy  && obOkL));
      bool rawSell    = (normalSell || (climaxSell && obOkS) || (rejectSell && obOkS));

      // 4. EMA Crosses
      bool ema3Down = (i > 0 && ema3[i-1] >= ema5[i-1]  && ema3[i] < ema5[i]);
      bool ema3Up   = (i > 0 && ema3[i-1] <= ema5[i-1]  && ema3[i] > ema5[i]);
      bool ema9Down = (i > 0 && ema9[i-1] >= ema21[i-1] && ema9[i] < ema21[i]);
      bool ema9Up   = (i > 0 && ema9[i-1] <= ema21[i-1] && ema9[i] > ema21[i]);

      // 5. Simulated Single Trade Management (exact Pine v6 order)
      bool closedThisBar = false;
      if(!activeTrade.done && i > activeTrade.entryBar)
      {
         bool slHit = (activeTrade.dir == 1)
            ? (InpSlTrig == TRIG_WICK ? low[i] <= activeTrade.sl : close[i] < activeTrade.sl)
            : (InpSlTrig == TRIG_WICK ? high[i] >= activeTrade.sl : close[i] > activeTrade.sl);
         bool tpHit = (activeTrade.dir == 1)
            ? (InpSlTrig == TRIG_WICK ? high[i] >= activeTrade.tp : close[i] >= activeTrade.tp)
            : (InpSlTrig == TRIG_WICK ? low[i] <= activeTrade.tp : close[i] <= activeTrade.tp);
         bool exitBull = ((InpUseEma9Exit && ema9Down) || (InpUseEma3Exit && ema3Down));
         bool exitBear = ((InpUseEma9Exit && ema9Up)   || (InpUseEma3Exit && ema3Up));
         bool emaExit  = (isConf && InpUseEmaExit && (i - activeTrade.entryBar >= InpEmaExitMinBars) &&
                          ((activeTrade.dir == 1 && exitBull) || (activeTrade.dir == -1 && exitBear)));

         if(slHit || tpHit || emaExit)
         {
            double exitPx = slHit ? activeTrade.sl : (tpHit ? activeTrade.tp : close[i]);
            double pnlPts = (activeTrade.dir == 1) ? (exitPx - activeTrade.entry) : (activeTrade.entry - exitPx);
            double pnlUsd = pnlPts * usdScale;
            if(inHist)
            {
               dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
               dayT++; wkT++; moT++;
               if(slHit && activeTrade.beDone) { dayB++; wkB++; moB++; totB++; beExits++; }
               else if(slHit)                  { dayL++; wkL++; moL++; totL++; }
               else if(tpHit)                  { dayW++; wkW++; moW++; totW++; }
               else if(emaExit)
               {
                  emaExits++;
                  if(pnlUsd > 0.0) { dayW++; wkW++; moW++; totW++; }
                  else             { dayL++; wkL++; moL++; totL++; }
               }
               if(InpShowHitLines)
                  DrawTrendSeg(g_prefix + "TR_" + IntegerToString(activeTrade.entryBar),
                               activeTrade.entryTime, activeTrade.entry, time[i], exitPx,
                               (pnlPts >= 0.0 ? clrLime : clrRed), 1, STYLE_DASH);
            }
            activeTrade.done = true;
            closedThisBar    = true;
            lastCloseBar     = i;
         }
         else if(InpUseBe)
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
                  activeTrade.sl     = NormalizeDouble(newSl, _Digits);
                  activeTrade.beDone = true;
               }
            }
         }
      }

      // 6. New Signal (confirmed bars only, single trade + cooldown)
      if(isConf && activeTrade.done && !closedThisBar && (i - lastCloseBar > InpCooldownBars) && (rawBuy || rawSell))
      {
         int dir = rawBuy ? 1 : -1;
         double entryPx = NormalizeDouble(close[i], _Digits);
         double buf = atrVal * InpSlBufferMult;
         double slRaw;
         if(InpSlMethod == SL_MANUAL_DIST)
            slRaw = (dir == 1) ? (entryPx - UsdToPriceDist(InpSlManualUsd)) : (entryPx + UsdToPriceDist(InpSlManualUsd));
         else if(InpSlMethod == SL_ATR)
            slRaw = (dir == 1) ? (entryPx - slAtrVal) : (entryPx + slAtrVal);
         else
            slRaw = (dir == 1) ? (low[i] - buf) : (high[i] + buf);

         double risk = MathMax(mintick, MathAbs(entryPx - slRaw));
         double tpDist = (InpTpMethod == TP_MANUAL_DIST) ? UsdToPriceDist(InpTpManualUsd) : (risk * InpTpRr);
         double tpRaw  = (dir == 1) ? (entryPx + tpDist) : (entryPx - tpDist);
         double slPx   = NormalizeDouble(slRaw, _Digits);
         double tpPx   = NormalizeDouble(tpRaw, _Digits);

         string tag = "NORMAL";
         if(dir == 1)
         {
            if(rejectBuy && !normalBuy)      tag = "REJECT";
            else if(climaxBuy && !normalBuy) tag = "CLIMAX";
         }
         else
         {
            if(rejectSell && !normalSell)      tag = "REJECT";
            else if(climaxSell && !normalSell) tag = "CLIMAX";
         }

         activeTrade.dir = dir; activeTrade.entry = entryPx; activeTrade.initialSl = slPx;
         activeTrade.sl = slPx; activeTrade.tp = tpPx; activeTrade.bestPx = entryPx;
         activeTrade.entryBar = i; activeTrade.entryTime = time[i];
         activeTrade.done = false; activeTrade.beDone = false; activeTrade.entryTag = tag;

         if(inHist)
            DrawArrowObj(g_prefix + "ARR_" + IntegerToString(i), time[i],
                         dir == 1 ? low[i] - atrVal * 0.35 : high[i] + atrVal * 0.35, dir == 1);

         if(i == n - 2 && allowLiveTrade)
            OpenEaTrade(dir, entryPx, slPx, tpPx, tag, time[i]);
      }

      if(i == n - 1)
      {
         bool domBuy = (buyScore >= sellScore);
         lBuyScore = buyScore; lSellScore = sellScore;
         lMomOk  = domBuy ? momOkL : momOkS;
         lStrOk  = domBuy ? structOkL : structOkS;
         lVwapOk = domBuy ? vwapOkL : vwapOkS;
         lMacdOk = domBuy ? fMacdOkL : fMacdOkS;
         lRsiOk  = domBuy ? rsiOkL : rsiOkS;
         lNearDem = nearDemand; lNearSup = nearSupply;
         lRawBuy = rawBuy; lRawSell = rawSell;
         lVolRatio = volRatio; lRngRatio = rangeRatio;
         lRsi = rsi[i]; lMacdHist = macdHist[i];
      }
   }

   // Draw latest OB boxes (up to 10)
   if(InpShowOb)
   {
      int totalOb = ArraySize(obBoxes);
      int startOb = MathMax(0, totalOb - 10);
      for(int k = startOb; k < totalOb; k++)
      {
         color cBox = obBoxes[k].isDemand ? C'14,116,144' : C'159,18,57';
         DrawRect(g_prefix + "OB_" + IntegerToString(k), obBoxes[k].tStart, obBoxes[k].top,
                  obBoxes[k].tEnd, obBoxes[k].bottom, cBox, true);
      }
   }

   // Draw active trade SL/TP lines
   if(!activeTrade.done && InpShowHitLines)
   {
      DrawTrendSeg(g_prefix + "ACT_E",  activeTrade.entryTime, activeTrade.entry, time[n-1], activeTrade.entry, clrWhite, 1, STYLE_DOT);
      DrawTrendSeg(g_prefix + "ACT_SL", activeTrade.entryTime, activeTrade.sl,    time[n-1], activeTrade.sl,    clrRed,   2, STYLE_SOLID);
      DrawTrendSeg(g_prefix + "ACT_TP", activeTrade.entryTime, activeTrade.tp,    time[n-1], activeTrade.tp,    clrLime,  2, STYLE_SOLID);
   }

   // Styled Dashboard Card (matching app compact card + 10-day stats)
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
      TimeToStruct(time[n - 1], dpNow);
      string dayHdr = "TODAY (" + StringFormat("%02d", dpNow.day) + " " + MonthAbbr(dpNow.mon) + ")";
      string modeLbl = (InpSigMode == SIG_NORMAL) ? "NORMAL" : ((InpSigMode == SIG_STRICT) ? "STRICT" : "EASY");
      string topTitle = "AMB-2.0 (" + modeLbl + ")";

      datetime nowSrv = TimeCurrent();
      int todayKey = GetGuardDayKey(nowSrv);
      bool isLocked = (g_dailyLockedDay == todayKey);
      bool inSess = IsInsideTradeSession(nowSrv);

      string statusTxt = isLocked ? (g_dailyLockMode == "PROFIT" ? "PROFIT HIT - OFF" : "LOSS HIT - OFF")
                       : (!inSess ? "WAIT 07:00-18:30"
                       : (!activeTrade.done ? ("ACTIVE " + (activeTrade.dir == 1 ? "BUY" : "SELL"))
                       : (lRawBuy ? "SIGNAL BUY" : (lRawSell ? "SIGNAL SELL" : "READY - SCANNING"))));
      color statusCol = isLocked ? (g_dailyLockMode == "PROFIT" ? clrLime : clrTomato)
                      : (!inSess ? clrGold
                      : (!activeTrade.done ? clrAqua : ((lRawBuy || lRawSell) ? clrLime : clrGold)));

      int fSz = MathMax(7, InpTblFontSize);
      int cardW = 248;
      int hdrH = 22;
      int barH = 19;
      int rowH = 17;
      int cardH = hdrH + 10 * rowH + barH + rowH + barH + rowH + barH + 3 * rowH + rowH + 18;

      int chartW = (int)ChartGetInteger(0, CHART_WIDTH_IN_PIXELS, 0);
      int chartH = (int)ChartGetInteger(0, CHART_HEIGHT_IN_PIXELS, 0);
      int cardX = 12;
      int cardY = 22;
      if((InpTblCorner == CORNER_RIGHT_UPPER || InpTblCorner == CORNER_RIGHT_LOWER) && chartW > cardW + 20)
         cardX = chartW - cardW - 14;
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

      DrawDashBar("HDR", cardX, cardW, cy, hdrH, hdrBlue, topTitle, fSz);
      cy += hdrH + 3;

      string scTxt = "B:" + IntegerToString(lBuyScore) + "/5  S:" + IntegerToString(lSellScore) + "/5";
      DrawDashRow("SC", cardX, cardW, cy, "Score", scTxt,
                  (MathMax(lBuyScore, lSellScore) >= InpMinScore) ? limeCol : clrGold, fSz); cy += rowH;

      string vrTxt = DoubleToString(lVolRatio, 1) + "x / " + DoubleToString(lRngRatio, 1) + "x";
      DrawDashRow("VR", cardX, cardW, cy, "Vol/Rng", vrTxt, clrWhite, fSz); cy += rowH;

      DrawDashRow("F1", cardX, cardW, cy, "1. EMA9 Mom", lMomOk  ? "OK" : "X", lMomOk  ? okGreen : badRed, fSz); cy += rowH;
      DrawDashRow("F2", cardX, cardW, cy, "2. 9/21/55",  lStrOk  ? "OK" : "X", lStrOk  ? okGreen : badRed, fSz); cy += rowH;
      DrawDashRow("F3", cardX, cardW, cy, "3. VWAP/DI",  lVwapOk ? "OK" : "X", lVwapOk ? okGreen : badRed, fSz); cy += rowH;

      string macdRight = (lMacdOk ? "OK (" : "X (") + (lMacdHist >= 0 ? "+" : "") + DoubleToString(lMacdHist, 2) + ")";
      DrawDashRow("F4", cardX, cardW, cy, "4. MACD", macdRight, lMacdOk ? okGreen : badRed, fSz); cy += rowH;

      string rsiRight = (lRsiOk ? "OK " : "X ") + DoubleToString(lRsi, 0);
      DrawDashRow("F5", cardX, cardW, cy, "5. RSI Zone", rsiRight, lRsiOk ? okGreen : badRed, fSz); cy += rowH;

      string obTxt = (lNearDem ? "DEMAND" : (lNearSup ? "SUPPLY" : "CLEAR"));
      DrawDashRow("OB", cardX, cardW, cy, "OB Zone", obTxt, lNearDem ? okGreen : (lNearSup ? badRed : clrSilver), fSz); cy += rowH;

      DrawDashRow("ST", cardX, cardW, cy, "Status", statusTxt, statusCol, fSz); cy += rowH;

      string guardTxt = "P$" + DoubleToString(InpDailyProfitTarget, 0) +
                        " L$" + DoubleToString(InpDailyLossLimit, 0) +
                        " | " + StringFormat("%02d", InpSessStartHHMM / 100) + "-" +
                        StringFormat("%02d:%02d", InpSessEndHHMM / 100, InpSessEndHHMM % 100);
      DrawDashRow("GD", cardX, cardW, cy, "Guard", guardTxt,
                  isLocked ? clrTomato : (inSess ? okGreen : clrGold), fSz); cy += rowH + 1;

      DrawDashBar("TDY", cardX, cardW, cy, barH, hdrPurp, dayHdr, fSz - 1);
      cy += barH + 3;
      string tdyTxt = IntegerToString(dayW) + "/" + IntegerToString(dayL) + "/" + IntegerToString(dayB) +
                      " (" + DoubleToString(dayPct, 0) + "%)";
      DrawDashRow("TD", cardX, cardW, cy, "W/L/B", tdyTxt, dayPct >= 50.0 ? limeCol : clrGold, fSz); cy += rowH;

      DrawDashBar("TOT", cardX, cardW, cy, barH, hdrPurp, "TOTAL (ALL)", fSz - 1);
      cy += barH + 3;
      string totTxt = IntegerToString(totW) + "/" + IntegerToString(totL) + "/" + IntegerToString(totB) +
                      " (" + DoubleToString(totPct, 0) + "%)";
      DrawDashRow("TT", cardX, cardW, cy, "W/L/B", totTxt, totPct >= 50.0 ? limeCol : clrGold, fSz); cy += rowH;

      DrawDashBar("PNL", cardX, cardW, cy, barH, hdrPurp, "PNL ($) D / W / M", fSz - 1);
      cy += barH + 3;
      DrawDashRow("PD", cardX, cardW, cy, "DAY", FmtSignedUsd(dayPnl) + " | T:" + IntegerToString(dayT),
                  dayPnl >= 0.0 ? limeCol : badRed, fSz); cy += rowH;
      DrawDashRow("PW", cardX, cardW, cy, "WK",  FmtSignedUsd(weekPnl) + " | T:" + IntegerToString(wkT),
                  weekPnl >= 0.0 ? limeCol : badRed, fSz); cy += rowH;
      DrawDashRow("PM", cardX, cardW, cy, "MO",  FmtSignedUsd(monthPnl) + " | T:" + IntegerToString(moT),
                  monthPnl >= 0.0 ? limeCol : badRed, fSz); cy += rowH;

      DrawDashBox(g_prefix + "SEP", cardX + 6, cy - 1, cardW - 12, 1, sepCol, sepCol, 11);
      string footL = "BEx:" + IntegerToString(beExits) + " EMAx:" + IntegerToString(emaExits);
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

export function downloadAmbZonaEaTxt(
  cfg: M1AmbZonaConfig,
  meta: { pairLabel: string; timeframeLabel?: string }
): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const safePair = sanitizeAscii(meta.pairLabel || 'XAUUSD');
  const safeTf = sanitizeAscii(meta.timeframeLabel || '5m');
  const eaSource = buildAmbZonaEaSource(cfg, safePair);

  const header = [
    '/*',
    '  AMB-2.0 (MACD SCALP PRO V6.4) - ALL-IN-ONE MQL5 EXPERT ADVISOR (INDICATOR + AUTO-TRADE EA)',
    `  Pair: ${safePair} | Chart TF: ${safeTf} | Exported: ${dateStr}`,
    '  IMPORTANT - INSTALL IN EXPERTS FOLDER (NOT Indicators):',
    '  1. Open MT5 -> File -> Open Data Folder -> MQL5 -> Experts',
    '  2. Create new file: AMB20_ScalpPro_V64_EA.mq5',
    '  3. Copy ALL text from this .txt file, paste inside MetaEditor, press F7 to Compile',
    '  4. Enable "Algo Trading" in MT5 top toolbar and attach to your chart timeframe',
    '  5. Exact currently saved panel settings are already embedded in input defaults below.',
    '*/',
    '',
  ].join('\n');

  const blob = new Blob([header + eaSource], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFilePair = safePair.replace(/[^A-Za-z0-9_-]/g, '');
  a.href = url;
  a.download = `AMB20_EA_AutoTrade_${safeFilePair || 'XAUUSD'}_${dateStr}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
