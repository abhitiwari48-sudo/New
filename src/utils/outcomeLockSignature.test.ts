import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  THIRTY_DAYS_5M_BARS,
  computeBarCoverageStats,
  computeEngineConfigSignature,
  isLockedOutcomeValidForConfig,
} from './outcomeLockSignature';
import { DEFAULT_AMBI_CONFIG } from '../engine/ambiEngine';
import { DEFAULT_M1_AMB_ZONA_CONFIG } from '../engine/m1AmbZonaPivot';
import { CORE_PRESETS, DEFAULT_LUX_ALGO_CONFIG } from '../engine/presets';
import { DEFAULT_MANUAL_RISK_CONFIG } from '../config/pairs';

const baseCore = CORE_PRESETS.gold_sniper.config;

describe('outcomeLockSignature', () => {
  it('generates identical signature for identical settings regardless of key order', () => {
    const sigA = computeEngineConfigSignature('amb_zona', {
      ambZonaConfig: DEFAULT_M1_AMB_ZONA_CONFIG,
      manualRisk: DEFAULT_MANUAL_RISK_CONFIG,
      emaExitMinBars: 3,
    });
    const reordered = {
      ...DEFAULT_M1_AMB_ZONA_CONFIG,
      tpManual: DEFAULT_M1_AMB_ZONA_CONFIG.tpManual,
      slManual: DEFAULT_M1_AMB_ZONA_CONFIG.slManual,
    };
    const sigB = computeEngineConfigSignature('amb_zona', {
      ambZonaConfig: reordered,
      manualRisk: { fullTpUsd: DEFAULT_MANUAL_RISK_CONFIG.fullTpUsd, enabled: DEFAULT_MANUAL_RISK_CONFIG.enabled, tp1Usd: DEFAULT_MANUAL_RISK_CONFIG.tp1Usd, slUsd: DEFAULT_MANUAL_RISK_CONFIG.slUsd },
      emaExitMinBars: 3,
    });
    assert.equal(sigA, sigB);
  });

  it('changes signature when any manual SL/TP/BE/filter input changes', () => {
    const ambiBase = computeEngineConfigSignature('ambi', { ambiConfig: DEFAULT_AMBI_CONFIG });
    const ambiSlEdited = computeEngineConfigSignature('ambi', {
      ambiConfig: { ...DEFAULT_AMBI_CONFIG, slManual: DEFAULT_AMBI_CONFIG.slManual + 1 },
    });
    assert.notEqual(ambiBase, ambiSlEdited);

    const ambBase = computeEngineConfigSignature('amb_zona', {
      ambZonaConfig: DEFAULT_M1_AMB_ZONA_CONFIG,
      manualRisk: DEFAULT_MANUAL_RISK_CONFIG,
      emaExitMinBars: 3,
    });
    const ambTpEdited = computeEngineConfigSignature('amb_zona', {
      ambZonaConfig: { ...DEFAULT_M1_AMB_ZONA_CONFIG, tpManual: DEFAULT_M1_AMB_ZONA_CONFIG.tpManual + 5 },
      manualRisk: DEFAULT_MANUAL_RISK_CONFIG,
      emaExitMinBars: 3,
    });
    assert.notEqual(ambBase, ambTpEdited);

    const arkBase = computeEngineConfigSignature('ark', {
      coreConfig: baseCore,
      luxConfig: DEFAULT_LUX_ALGO_CONFIG,
      manualRisk: DEFAULT_MANUAL_RISK_CONFIG,
      emaExitMinBars: 3,
    });
    const arkRiskEdited = computeEngineConfigSignature('ark', {
      coreConfig: baseCore,
      luxConfig: DEFAULT_LUX_ALGO_CONFIG,
      manualRisk: { ...DEFAULT_MANUAL_RISK_CONFIG, enabled: true, slUsd: 12 },
      emaExitMinBars: 3,
    });
    assert.notEqual(arkBase, arkRiskEdited);
  });

  it('ignores pure display-only toggles so live locks stay stable', () => {
    const base = computeEngineConfigSignature('ambi', { ambiConfig: DEFAULT_AMBI_CONFIG });
    const visualOnly = computeEngineConfigSignature('ambi', {
      ambiConfig: { ...DEFAULT_AMBI_CONFIG, showPressure: !DEFAULT_AMBI_CONFIG.showPressure },
    });
    assert.equal(base, visualOnly);
  });

  it('invalidates legacy or mismatched locked outcomes so trades recalculate', () => {
    const activeSig = 'ambi_12345678';
    assert.equal(isLockedOutcomeValidForConfig(undefined, activeSig), false);
    assert.equal(isLockedOutcomeValidForConfig({ cfgSig: undefined }, activeSig), false);
    assert.equal(isLockedOutcomeValidForConfig({ cfgSig: 'ambi_00000000' }, activeSig), false);
    assert.equal(isLockedOutcomeValidForConfig({ cfgSig: activeSig }, activeSig), true);
    assert.equal(
      isLockedOutcomeValidForConfig(
        { cfgSig: activeSig, rulesVer: 'ark_4_7_10' },
        activeSig,
        { isArkGold: true, requiredRulesVer: 'ark_manual_v1' }
      ),
      false
    );
    assert.equal(
      isLockedOutcomeValidForConfig(
        { cfgSig: activeSig, rulesVer: 'ark_manual_v1' },
        activeSig,
        { isArkGold: true, requiredRulesVer: 'ark_manual_v1' }
      ),
      true
    );
  });

  it('computes 30-day 5m coverage correctly', () => {
    assert.equal(THIRTY_DAYS_5M_BARS, 8640);
    const now = Date.UTC(2026, 11, 30, 0, 0, 0);
    const thirtyDaysAgo = now - 30 * 86_400_000;
    const stats = computeBarCoverageStats([{ time: thirtyDaysAgo }, { time: now }]);
    assert.equal(stats.spanDays, 30);
    assert.equal(stats.isFull30d, true);

    const shortStats = computeBarCoverageStats([
      { time: now - 5 * 86_400_000 },
      { time: now },
    ]);
    assert.equal(shortStats.spanDays, 5);
    assert.equal(shortStats.isFull30d, false);
  });
});
