# Manual web flow verification record

This record is for the 20-section web-flow checklist supplied for Refrigerator Helper. It is an execution log, not an implementation claim. **No browser or JCloud manual run has been recorded yet.** Keep failed and unresolved cases in the log.

## Test setup

| Field | Local | JCloud |
|---|---|---|
| URL | `http://localhost:5173` | pending deployment |
| Build / commit SHA |  |  |
| Browser / device |  |  |
| Run date |  |  |

| Account | Role | Prepared |
|---|---|---|
| A | Fridge owner | ☐ |
| B | Fridge member | ☐ |
| C | No fridge membership | ☐ |
| D | Join request pending | ☐ |
| E | Owner of another fridge | ☐ |

## Results

Add a separate row for **each checkbox** in the supplied checklist. Use the same case ID in both environments when repeating a case. Do not mark a case passed based only on a unit test.

| Case ID / checklist section | Environment | Preparation | Action | Expected result | Actual result | Status | Screenshot / evidence |
|---|---|---|---|---|---|---|---|
| 1. Access and guest state | Local | Not run |  |  |  | Not run |  |
| 1. Access and guest state | JCloud | Deployment pending |  |  |  | Blocked |  |
| 2. Registration | Local | Accounts not prepared |  |  |  | Not run |  |
| 2. Registration | JCloud | Deployment pending |  |  |  | Blocked |  |
| 3. Login and persistence | Local | Accounts not prepared |  |  |  | Not run |  |
| 3. Login and persistence | JCloud | Deployment pending |  |  |  | Blocked |  |
| 4. First-use onboarding | Local | Account C needed |  |  |  | Not run |  |
| 4. First-use onboarding | JCloud | Deployment pending |  |  |  | Blocked |  |
| 5. Fridge creation and invite codes | Local | Account A needed |  |  |  | Not run |  |
| 5. Fridge creation and invite codes | JCloud | Deployment pending |  |  |  | Blocked |  |
| 6. Join request and approval | Local | Accounts A and D needed |  |  |  | Not run |  |
| 6. Join request and approval | JCloud | Deployment pending |  |  |  | Blocked |  |
| 7. Fridge list and switching | Local | Accounts A and E needed |  |  |  | Not run |  |
| 7. Fridge list and switching | JCloud | Deployment pending |  |  |  | Blocked |  |
| 8. Item creation | Local | Member account and fridge needed |  |  |  | Not run |  |
| 8. Item creation | JCloud | Deployment pending |  |  |  | Blocked |  |
| 9. Item list and badges | Local | Boundary-date fixtures needed |  |  |  | Not run |  |
| 9. Item list and badges | JCloud | Deployment pending |  |  |  | Blocked |  |
| 10. Item edit and status changes | Local | Shared and personal items needed |  |  |  | Not run |  |
| 10. Item edit and status changes | JCloud | Deployment pending |  |  |  | Blocked |  |
| 11. Rescue requests | Local | Accounts A and B needed |  |  |  | Not run |  |
| 11. Rescue requests | JCloud | Deployment pending |  |  |  | Blocked |  |
| 12. Member management | Local | Accounts A and B needed |  |  |  | Not run |  |
| 12. Member management | JCloud | Deployment pending |  |  |  | Blocked |  |
| 13. Shopping, statistics, recipes, activity | Local | Fridge history needed |  |  |  | Not run |  |
| 13. Shopping, statistics, recipes, activity | JCloud | Deployment pending |  |  |  | Blocked |  |
| 14. Community | Local | Public and signed-in sessions needed |  |  |  | Not run |  |
| 14. Community | JCloud | Deployment pending |  |  |  | Blocked |  |
| 15. Profile | Local | Two accounts needed |  |  |  | Not run |  |
| 15. Profile | JCloud | Deployment pending |  |  |  | Blocked |  |
| 16. Permission isolation | Local | Accounts A–E needed |  |  |  | Not run |  |
| 16. Permission isolation | JCloud | Deployment pending |  |  |  | Blocked |  |
| 17. Errors and edge cases | Local | Network and two sessions needed |  |  |  | Not run |  |
| 17. Errors and edge cases | JCloud | Deployment pending |  |  |  | Blocked |  |
| 18. Data persistence | Local | Second browser/device needed |  |  |  | Not run |  |
| 18. Data persistence | JCloud | Deployment pending |  |  |  | Blocked |  |
| 19. Logout | Local | Two accounts needed |  |  |  | Not run |  |
| 19. Logout | JCloud | Deployment pending |  |  |  | Blocked |  |
| 20. Deployment-only checks | Local | Not applicable |  |  |  | Not applicable |  |
| 20. Deployment-only checks | JCloud | Deployment pending |  |  |  | Blocked |  |

## Status definitions

- **Pass**: observed in the specified environment and supported by evidence.
- **Fail**: observed behavior differs from expected; preserve the failure and file an issue.
- **Blocked**: cannot run because deployment, account, configuration, or another prerequisite is missing.
- **Not run**: no attempt has been made.
- **Not applicable**: the case does not apply to that environment.

## Automated checks already run

These results do not replace the manual cases above:

- `npm test`: 38 tests passed.
- `npm run test:rules`: 21 Firestore Emulator Rules tests passed.
- `npm run build`: passed.
- GitHub Actions CI for commit `236d8d1`: passed.
