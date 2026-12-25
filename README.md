# Smart Roster Management System

A web-based roster management system for managing employees, brands, processes, staffing requirements, availability, monthly roster generation, conflict detection, manual adjustments, and roster publication.

## Overview

The system helps managers build and maintain monthly employee rosters while respecting operational requirements and employee constraints.

Core capabilities:

- Maintain brands, processes, pods, employees, and employee-to-process eligibility.
- Configure minimum staffing requirements for each brand/process combination.
- Configure working-day rules and calendar exceptions.
- Record employee weekly offs and date-specific availability, including planned leave and comp-offs.
- Generate monthly rosters using a constraint-aware allocation algorithm.
- Identify coverage gaps and scheduling conflicts.
- Add manual assignments and reassign scheduled employees with validation.
- View roster information at company, pod, brand, process, and employee levels.
- Publish a monthly roster and lock it against further edits until it is unpublished.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Charts | Recharts |
| API style | REST |

## Main Modules

### 1. Master data management

The system stores the core entities required for scheduling:

- Employees
- Pods and pod leads
- Brands
- Processes
- Brand-process combinations
- Employee-process eligibility

A brand-process combination defines which process is operated for a brand and the minimum number of employees required.

### 2. Working rules and availability

Scheduling considers:

- Working days configured for each brand-process combination.
- Minimum staffing requirements.
- Calendar exceptions, such as holidays or special operating days.
- Employee active/inactive status.
- Employee eligibility for a process.
- Weekly offs.
- Date-specific availability, such as planned leave and comp-offs.

### 3. Monthly roster generation

The manager selects a year and month. The backend builds daily staffing requirements from operating rules and calendar exceptions, then allocates eligible employees to the required brand-process combinations.

The generated roster can contain scheduled assignments and unresolved coverage gaps/conflicts where the required staffing cannot be fulfilled.

### 4. Conflict detection

The system identifies scheduling problems such as:

- Coverage gaps.
- Insufficient staffing.
- Employee unavailability.
- Overlapping assignments.
- Rule violations.

Conflicts are surfaced so that a manager can review and resolve them before publishing.

### 5. Manual roster management

Managers can add a manual assignment or reassign an existing scheduled entry.

Manual changes are validated against employee status, process eligibility, availability, weekly offs, duplicate same-day assignments, operating rules, staffing limits, and publication status.

Manual assignments are preserved during subsequent roster generation/revalidation rather than being silently overwritten.

### 6. Publication

A monthly roster has a publication state:

- **Draft:** Managers can make permitted changes.
- **Published:** The month is locked against edits.
- **Unpublished:** The month returns to an editable draft state.

The backend enforces the lock; it is not only a frontend restriction.

## Scheduling Algorithm

### Why a basic greedy algorithm was not sufficient

The initial approach used a greedy allocation strategy: choose an available eligible employee for a requirement, assign them, and continue to the next requirement.

A basic greedy algorithm makes a locally reasonable choice at each step. The problem is that a locally good choice can make later requirements impossible to fill.

For example:

- Process A needs two employees.
- Process B needs one employee.
- Employee X is eligible for both A and B.
- Employee Y is eligible only for A.
- Employee Z is eligible only for A.

If the algorithm assigns X and Y to A first, B may be left without an eligible employee. But assigning Y and Z to A leaves X available for B, allowing both requirements to be fulfilled.

The issue is not that greedy algorithms are always bad. The issue is that a simple first-fit greedy choice does not consider the effect of an assignment on the remaining requirements.

### Current approach: flexibility-first ordering with recursive allocation

The current scheduler uses a constraint-aware search strategy.

**Step 1 — Build daily requirements**

For each date, the system derives the required staffing for each brand-process combination from operating rules and calendar exceptions.

**Step 2 — Build eligible employee candidates**

For each requirement, the candidate list is restricted to employees who:

- Are active.
- Are eligible for the relevant process.
- Are available on that date.
- Are not on a weekly off.
- Are not already occupied by another assignment on that date.

**Step 3 — Preserve manual assignments**

Existing manual assignments are treated as fixed decisions. Their employees are reserved for that date and are not reassigned by the automatic allocator.

This matters because a manager's explicit decision should not disappear merely because the roster is regenerated or revalidated. If a manual assignment becomes inconsistent with a changed rule or availability record, the system should report the issue for review rather than silently deleting the assignment.

**Step 4 — Prioritize the least flexible requirements**

The scheduler calculates the flexibility of a requirement:

`flexibility = number of available eligible employees - remaining employees required`

Requirements with fewer choices are handled first.

This is a constrained-first heuristic, also known as a fail-first strategy. It reduces the chance that a highly constrained process is left until the end, after its few eligible employees have already been used elsewhere.

**Step 5 — Explore allocation choices recursively**

Instead of committing immediately to the first available employee, the allocator explores possible allocation counts for each requirement, from zero up to the remaining staffing requirement.

It tracks which employees have already been used and evaluates the resulting allocations.

**Step 6 — Select the best allocation**

The objective is lexicographic:

1. Fulfil the maximum number of process staffing requirements.
2. Among solutions with the same number of fulfilled requirements, maximize the total number of assignments.

This prioritizes complete coverage of more requirements rather than maximizing the raw number of assignments in a way that could leave several processes partially staffed.

### Is this best-first search or branch and bound?

The implementation combines a **best-first ordering heuristic** with **recursive search**:

- The best-first part is the ordering of requirements by flexibility. The most constrained requirements are considered first.
- The recursive search explores alternative allocation choices rather than accepting the first locally valid choice.
- It keeps the best solution found according to the scheduling objective.

A technical distinction is important: this should be called **branch and bound** only if the implementation calculates an upper bound on the best possible result from a partial allocation and prunes branches that cannot beat the current best solution. If the implementation explores alternatives but does not perform that bound-based pruning, describe it as *flexibility-ordered recursive backtracking/search*, not full branch and bound.

This distinction avoids overstating the algorithm in a technical review. If bound-based pruning is present in the current `findBestAllocation` implementation, document the actual upper-bound calculation and pruning condition here.

### Why the algorithm was changed

The change was made to address a limitation in the basic greedy strategy:

| Basic greedy allocation | Current constraint-aware search |
|---|---|
| Makes a local choice and moves forward | Considers alternative allocation choices |
| Can consume an employee needed by a more constrained process | Orders constrained requirements first |
| May leave later requirements unfilled despite a feasible overall allocation | Evaluates combinations to find a better overall allocation |
| Simple and fast, but can produce avoidable coverage gaps | More deliberate; search cost increases as the problem grows |
| Does not naturally compare complete allocation outcomes | Scores outcomes by fulfilled requirements and total assignments |

The trade-off is computational cost. Recursive search can examine many combinations as the number of requirements and eligible employees increases. The constrained-first ordering helps guide the search, but it does not by itself guarantee fast execution for every large scheduling problem. For larger datasets, explicit branch-and-bound pruning or other optimization techniques may be needed.

### Algorithm limitations

The scheduler is a practical allocation engine, not a proof that every real-world scheduling objective is globally optimized.

Its result depends on the constraints and objective currently modelled. For example, fairness of workload, employee preferences, consecutive working days, shift lengths, and balancing assignments across employees are not automatically optimized unless they are explicitly represented in the algorithm.

The system should report unresolved coverage gaps rather than assigning an ineligible or unavailable employee to make the roster appear complete.

## API and Application Setup

The project uses a React frontend and an Express backend. Exact local scripts and environment variable names depend on the checked-in project configuration; use the scripts in each package's `package.json` and the backend's environment example/configuration.

### Prerequisites

- Node.js and npm
- PostgreSQL
- A database created for the application

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Zoyakhan8/smart-roaster.git
   cd smart-roaster
   ```

2. Install frontend and backend dependencies from their respective project directories:

   ```bash
   cd client
   npm install
   ```

   ```bash
   cd ../server
   npm install
   ```

3. Configure the backend environment variables for the PostgreSQL connection and any other settings required by the server.

4. Run the Drizzle migrations using the migration script/configuration defined in the backend project.

5. Start the backend and frontend using the scripts defined in their respective `package.json` files.

> Add the exact environment variable names, migration command, and start commands from the current project configuration before submitting this README. They should not be guessed.

## Suggested End-to-End Demonstration

1. Create a brand.
2. Create a process.
3. Create a brand-process combination and set its minimum staffing requirement.
4. Create or select employees and configure their pod and process eligibility.
5. Configure weekly offs and date-specific availability.
6. Configure operating rules and calendar exceptions.
7. Generate a monthly roster.
8. Review coverage gaps and conflicts.
9. Add a manual assignment or reassign an employee, then demonstrate validation by attempting an invalid assignment.
10. Publish the month and demonstrate that edits are rejected.
11. Unpublish the month and demonstrate that editing is available again.
12. Change an employee's availability and show how affected assignments are identified while manual assignments are preserved.
## Technical Discussion: Design Decisions and Trade-offs

The following answers explain the reasoning behind the system and are intended to support a technical walkthrough. They describe the current design; where a capability is not implemented, it is identified as a possible improvement rather than presented as an existing feature.

### 1. How did you model employees, brands, processes, pods, and their relationships?

I modelled the system using relational tables in PostgreSQL because the data has clear relationships and needs consistency.

- **Employees** store employee details, their pod, and active status.
- **Pods** group employees. A pod can also reference an employee as its pod lead.
- **Brands** represent the clients or business accounts being supported.
- **Processes** represent the types of work performed, such as Customer Support, Retention, or NDR.
- **Brand-process combinations** connect a brand to a process and store the minimum staffing requirement for that combination.
- **Employee assignments/eligibility** connect employees to the brand-process combinations they are qualified to work on.
- **Employee weekly offs** and **employee availability** store recurring days off and date-specific unavailability.
- **Roster entries** store the actual employee, date, brand-process combination, and roster status for each scheduled assignment.

This separates master data from scheduling data. For example, an employee's eligibility is not the same as an actual roster assignment: eligibility says what work the employee can do, while a roster entry says what work the employee has been assigned on a particular date.

The relationships are enforced with foreign keys and uniqueness constraints where appropriate. This reduces orphan records and prevents duplicate combinations such as an employee having the same weekly-off day recorded more than once.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?

The backend first builds daily requirements for the selected month using the configured operating rules and calendar exceptions. Each requirement identifies a date, a brand-process combination, and the number of employees required.

For each date and requirement, the scheduler builds a candidate list. A candidate must be active, eligible for that process, available on that date, and not on a weekly off. The scheduler also prevents one employee from being assigned to multiple processes on the same date.

The allocator handles the more constrained requirements first, using the number of available candidates relative to the remaining staffing requirement as a flexibility measure. It then explores allocation alternatives recursively and evaluates the resulting allocation.

The objective is to fulfil as many complete process staffing requirements as possible, and then maximize the total number of assignments among solutions with the same number of fulfilled requirements.

After generation, the roster and conflict records make unfulfilled requirements visible. A roster is not considered fully covered merely because a generation request succeeded: the actual assignments must meet the required staffing counts and respect the applicable employee and operating constraints.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?

I did not create separate scheduling logic for single-resource and multi-resource brands. I represented the difference through the minimum staffing requirement on each brand-process combination.

- If a brand-process combination needs one employee, its minimum staffing value is `1`.
- If it needs multiple employees, the value is the required number, such as `2` or more.

The same requirement-building and allocation logic handles both cases. This avoids maintaining two different scheduling paths and makes the system configurable when staffing needs change.

The requirement is attached to the brand-process combination rather than only to the brand, because one brand may need one employee for one process and several employees for another.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?

Eligibility alone does not make an employee assignable. The scheduler also checks date-specific availability and weekly offs.

If the employee is unavailable, they are excluded from the candidate list for that date. The system then looks for other eligible employees who are available and not already assigned elsewhere that day.

If no valid replacement exists, the required staffing cannot be fulfilled. The system should surface a coverage gap or insufficient-staffing conflict for the manager to review; it should not silently assign the unavailable employee.

This is especially important when one employee is the only eligible person across several processes. The system must not assume that the employee can cover multiple simultaneous requirements. The same-day assignment restriction prevents double-booking, and unresolved requirements remain visible.

### 5. How does your system handle conflicting requirements or insufficient staffing?

The scheduler checks constraints before making assignments. These include employee active status, process eligibility, weekly offs, date-specific availability, duplicate same-day assignments, operating rules, and minimum staffing.

The allocator prioritizes requirements with fewer available choices, then explores alternatives rather than committing to the first candidate. If the available workforce still cannot satisfy the requirements, the system records unresolved coverage problems instead of inventing an invalid assignment.

Managers can review conflicts and make permitted manual changes. Manual assignments are validated too: the system checks eligibility, availability, weekly offs, duplicate assignments, operating requirements, staffing limits, and whether the month is published.

A manual assignment is treated as a manager-controlled decision during later generation/revalidation. The system preserves it rather than silently replacing it. If a changed availability record makes a manual assignment problematic, that issue should be surfaced for human review.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?

**Automated:**

- Building daily requirements from operating rules and calendar exceptions.
- Finding eligible and available employees.
- Checking weekly offs and date-specific availability.
- Preventing duplicate same-day assignments.
- Allocating employees to requirements.
- Identifying coverage gaps and scheduling conflicts.
- Validating manual assignment and reassignment requests.
- Enforcing the published-month edit lock.

**Kept under human control:**

- Creating and maintaining brands, processes, employees, and staffing requirements.
- Defining employee eligibility and availability information.
- Reviewing conflicts that cannot be resolved automatically.
- Choosing manual assignments or reassignment decisions.
- Deciding when a roster is ready to publish and when to unpublish it.

I automated repetitive constraint checking and allocation, but kept operational decisions with managers. The algorithm can identify a feasible allocation based on the data and rules it has been given; it cannot reliably decide every business trade-off or know whether a manager's exception is appropriate. Keeping review and publication under human control also reduces the risk of an automatically generated roster being treated as final without inspection.

### 7. If the company doubled its team and brand count, what would you change about your solution?

I would first measure generation time and database query performance with a larger, representative dataset rather than assume that doubling the data automatically requires a complete redesign.

Potential changes include:

1. **Optimize candidate generation:** Fetch and index the data needed for a scheduling run efficiently, and avoid repeating the same database queries for every requirement.
2. **Add database indexes:** Review query plans and add indexes for frequently filtered or joined columns, such as dates, employee IDs, brand-process IDs, and eligibility relationships.
3. **Improve search pruning:** If the recursive search becomes expensive, add explicit upper-bound calculations and branch pruning, or evaluate a dedicated constraint-programming/optimization solver.
4. **Run generation as a background job:** For larger monthly schedules, use a job queue and expose progress and completion status rather than making a long-running HTTP request.
5. **Add observability:** Record generation duration, candidate counts, explored search states, unresolved requirements, and failure reasons.
6. **Strengthen concurrency control:** Prevent two managers from generating or editing the same monthly roster simultaneously, using transactions and suitable locking/version checks.
7. **Add load and regression tests:** Test larger datasets and difficult cases, including highly constrained employees and many overlapping requirements.

The goal would be to improve the bottlenecks demonstrated by measurements while retaining the existing relational model where it remains suitable.

### 8. If you had one additional week to work on this, what would you improve first?

My first priority would be stronger automated tests and scheduling observability, followed by explicit search pruning if performance measurements show that the recursive allocator needs it.

I would add test cases for:

- A requirement with exactly enough eligible employees.
- A requirement with no eligible employees.
- One employee eligible for several processes on the same date.
- An employee becoming unavailable after a draft roster has been generated.
- A manual assignment that must remain preserved during revalidation.
- Multiple requirements competing for the same limited pool of employees.
- Published-month edits being rejected through every write endpoint.

I would also add an audit trail for manual changes, conflict resolution, publishing, and unpublishing. That would make it easier to understand who changed a roster and why.

I would choose these improvements before adding more dashboard features because scheduling correctness, traceability, and predictable behaviour are the core responsibilities of this application.

### How to describe the allocation algorithm accurately

The implementation uses **flexibility-first requirement ordering with recursive allocation search**. The flexibility heuristic is a best-first-style ordering strategy: requirements with fewer choices are considered earlier. The recursive search considers alternative allocation choices and keeps the best result according to the objective described above.
## Project Structure

The project is divided into a React client and an Express server. The server contains the API routes, controllers, database models/schema, and scheduling logic. The client contains the pages and components for management, roster views, and publication.

smart-roaster/
│
├── client/
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── README.md
│   ├── vite.config.js
│   │
│   ├── public/
│   │
│   └── src/
│       ├── App.css
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       │
│       ├── assets/
│       ├── components/
│       ├── layouts/
│       ├── pages/
│       └── services/
│
└── server/
    ├── drizzle.config.js
    ├── package-lock.json
    ├── package.json
    │
    ├── drizzle/
    │
    └── src/
        ├── server.js
        │
        ├── config/
        ├── controller/
        ├── middleware/
        ├── model/
        ├── routes/
        ├── scripts/
        ├── services/
        └── utils/

## Future Improvements

- Add workload balancing and fairness objectives.
- Add more scheduling constraints, such as consecutive-day limits and shift preferences, if required by the business.
- Add explicit branch-and-bound upper-bound pruning if it is not already implemented.
- Add audit history for roster edits, publication, and unpublication.
- Add automated tests for large scheduling datasets and edge cases.
- Add role-based access control for managers, pod leads, and administrators.

## Repository

[Smart Roster Management System](https://github.com/Zoyakhan8/smart-roaster)
