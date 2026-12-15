"""Cross-check parity between Python domain engine and web/engine.js using Node."""

from __future__ import annotations

import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import pytest

from peerlearning import (
    PRESETS,
    build_demo_engine,
    run_simulation_preset,
)

FIXED_NOW_ISO = "2026-12-15T09:00:00Z"
FIXED_NOW = datetime(2026, 12, 15, 9, 0, tzinfo=timezone.utc)
REPO_ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not available")
def test_python_and_js_engine_parity():
    script = f"""
    const engine = require('./web/engine.js');
    const now = '{FIXED_NOW_ISO}';
    const state = engine.buildDemoState(now);
    const balances = Object.fromEntries(
      state.members.map(m => [m.id, engine.computeWalletBalance(m.ledger)])
    );
    const sims = Object.fromEntries(
      engine.SIMULATOR_PRESETS.map(p => [p.id, engine.runSimulationPreset(p.id, now)])
    );
    const leaderboard = engine.getLeaderboard(state);
    const recsMaya = engine.getRecommendations(state, 'm-maya', now, 4).map(r => r.offer.id);
    const csvMaya = engine.exportLedgerCsv(state, 'm-maya');
    console.log(JSON.stringify({{
      offerCount: state.offers.length,
      balances,
      sims,
      topMentor: leaderboard[0].memberId,
      recsMaya,
      csvMaya
    }}));
    """
    proc = subprocess.run(
        ["node", "-e", script],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    js_out = json.loads(proc.stdout)

    py_engine = build_demo_engine(FIXED_NOW)
    assert js_out["offerCount"] == len(py_engine.offers)

    for member in py_engine.members.values():
        assert js_out["balances"][member.id] == member.balance

    for preset_id in PRESETS:
        py_sim = run_simulation_preset(preset_id, FIXED_NOW)
        js_sim = js_out["sims"][preset_id]
        assert js_sim["outcome"] == py_sim["outcome"]
        assert js_sim["errorCode"] == py_sim["errorCode"]
        assert js_sim["beforeBalance"] == py_sim["beforeBalance"]
        assert js_sim["afterBalance"] == py_sim["afterBalance"]

    py_board = py_engine.get_leaderboard()
    assert js_out["topMentor"] == py_board[0]["memberId"]

    py_recs = [o.id for o in py_engine.get_recommendations("m-maya", FIXED_NOW, 4)]
    assert js_out["recsMaya"] == py_recs
    assert js_out["csvMaya"] == py_engine.export_ledger_csv("m-maya")
