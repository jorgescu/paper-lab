# Schneider · the averaged interface

John B. Schneider, [Understanding the FDTD Method](https://eecs.wsu.edu/~schneidj/ufdtd/), 2010. [Chapter 7](https://eecs.wsu.edu/~schneidj/ufdtd/chap7.pdf), §7.8, Fig. 7.7 and Eqs. 7.96–97. This is a published instructional benchmark. The reference is analytical, with no experimental ground truth. No figure or PDF is redistributed.

From the **Paper Lab** root after installing requirements.lock

```sh
python study.py validate schneider
python study.py run schneider trial.json
python study.py compare evidence/schneider.json trial.json
python study.py reproduce evidence/schneider.json
python paper-lab/upstream.py fresh-plots
```

Target the real-valued reflection at the mean E node only. Section 7.8 gives εᵣ = 1 → 4, node 2.5 and ten free-space samples per wavelength. Recompute the published grid formula with S = 0.8. S, absolute frequency, launch, boundaries and observation window are our procedure. We do not infer them from a plotted curve. Add a 50-sample control. [Specification](model_spec.yaml) · [criteria](../plan.md) · [method](../../docs/physics.md) · [Yee code](../../field-lab/yee.js).

| Cells/λ₀ | Real Γ measured | Grid target | Complex grid error | R+T using continuum weighting | Continuum agreement |
|---:|---:|---:|---:|---:|---|
| 10 | −0.2447691 | −0.2447496 | 0.00001998 | 1.200755 | Outside all three targets |
| 50 | −0.3306747 | −0.3306748 | 0.000000159 | 1.005338 | Within all three targets |

The continuum target is −1/3 at either density. At 10 cells the simulated and discrete amplitudes agree even though the continuum flux weighting gives a large residual. At 50 cells the residual shrinks. This is consistent with discretization effects. The procedure does not isolate every source of error or prove optimality over the entire locus. Status **PARTIALLY REPRODUCED**.

The vacuum control gives 0.29957499 m/ns against 0.299792458. The free fourth mode at 240 cells gives 59.95603 MHz against 59.95849. Smooth-mode RMS drops from 0.00223119 to 0.0000347545 V/m on 60 → 480 cells, final observed order 2.00021. These are original controls. Full values and residuals are in [the execution record](../../evidence/schneider.json).
