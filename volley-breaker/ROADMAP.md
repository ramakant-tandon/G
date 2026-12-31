# Volley Breaker: audit, economy, ads/premium plan

## Play Store se pehle band karne wale loopholes
1. Ads abhi simulated hain (AdMob SDK laga nahi, test IDs). Real AdMob lagao; reward sirf SDK ke "earned reward" callback par do.
2. Save phone par hai, root/backup se coins edit ho sakte hain. Signed save + Play Games cloud save.
3. Daily limits phone ki date badalne se reset ho sakte hain (verify karna). Server time use karo.
4. Premium kabhi localStorage flag se trust mat karo (neeche).
5. APK debug hai aur dev menu ON hai. Release: `VITE_DEV_MENU=false`, signed AAB.

## Economy (proposal, code mein abhi apply nahi)
| Cheez | Abhi | Suggested |
|---|---|---|
| Level clear bonus | 12 + stage x 0.3 (max 100) | 20 + stage x 0.3 (max 100) |
| Rewarded ad coins (5/day) | 25 | 60 |
| Level clear "2x coins" ad | - | optional button |
| Power 1 use | - | 200 coins ya 1 ad |

Orb/armoury price (trail orb ke andar):
| Tier | Coins | Andaza (~1,500 coins/day) |
|---|---|---|
| Common | 1,500-2,500 | 1-2 din |
| Rare | 4,000-6,000 | 3-4 din |
| Epic | 9,000-12,000 | 6-8 din |
| Legendary | 20,000+ | 2 hafte+ |

1,500/day ek andaza hai. Dev/test logs se asli coins per level naapkar prices tune karo.

## Retention ideas
- Daily challenge aur 7-din login streak.
- Level types: moving bricks, limited shots, portals, rescue, boss har 10th level.
- 3-star goals, star chests, weekly endless leaderboard.
- Har world mein 1 naya mechanic; har 3-5 level par chhota unlock.
- Haarne par 1 rewarded-ad revive (per run ek).

## Premium architecture
- Products: `remove_ads_monthly` ($1 subscription), `remove_ads_lifetime` ($15 one-time, non-consumable). Sirf Google Play Billing.
- Ek hi `EntitlementService`: `adFree = lifetime || subscriptionActive`. Banner aur ad modal sirf isi se poochein.
- Verify: purchase token -> backend -> Play Developer API -> acknowledge (3 din ke andar, warna auto refund).
- App start/resume par purchases query karo (restore, cancel, refund handle). Offline: last verified state thode din cache.
- Ad-free user ko reward bina ad ke, same daily cap ke saath.
- Lifetime lene wale ko monthly cancel karne ka Play link dikhao.

## Performance (aapke logs)
Moto G24 Power par average FPS lagbhag 23 aur kai lag spikes. Agla kaam: particles/trails ka cap, offscreen caching, profiling. Assets ki quality kam nahi karni.
