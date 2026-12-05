# Liu & Layland · the cost of reversing priority

C. L. Liu and James W. Layland, [Scheduling Algorithms for Multiprogramming in a Hard-Real-Time Environment](https://doi.org/10.1145/321738.321743), Journal of the ACM 20(1), 46–61 (1973), Fig. 2 and accompanying example. [University-hosted reference](https://web.cs.wpi.edu/~cs3013/a09/Papers/Liu%20%26%20Layland%2C%20Real-time%20Scheduling.pdf).

Start at the Paper Lab root after installing requirements.lock.

```sh
python study.py validate liu
python study.py run liu schedule.json
python study.py compare evidence/liu.json schedule.json
python study.py reproduce evidence/liu.json
```

[Specification](model_spec.yaml) · [criteria](../plan.md) · [executable](../../study.py) · [trace](../../evidence/liu.json). One ideal processor, synchronous periodic independent tasks, full preemption, no blocking, no overhead. D = T = (2,5). Costs are (1,k). Use integer ticks and admit releases in [0,10), draining the jobs even beyond the horizon. The figure supplies periods, costs and priorities. The exact number of misses in a finite release window is our measurement.

| Rule | k | Expected any miss | Observed misses |
|---|---:|---|---:|
| RM | 1 | No | 0 |
| RM | 2 | No | 0 |
| RM | 3 | Yes | 2 |
| FP, B first | 1 | No | 0 |
| FP, B first | 2 | Yes | 1 |
| EDF | 2 | No | 0 |
| EDF | 3 | Yes | 1 |

All seven traces agree with the independent Chronos tick oracle. The cases k=3 and EDF are extensions. For k=2 and RM, the worst-case B response iterates 2 → 3 → 4 and meets D=5. U = 0.9 exceeds the sufficient two-task RM bound 2(√2−1). This is an exact counterexample to treating that bound as necessary. Reversing priority puts A's first completion at tick 3 after its deadline at 2. There is no claim of measuring a kernel or proving the general theorem. Resource locking in Counterfactual Lab deliberately violates task independence. Utilization gates then report outside assumptions. The Python oracle is limited to independent cases.
