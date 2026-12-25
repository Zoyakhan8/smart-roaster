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

## Project Structure

The project is divided into a React client and an Express server. The server contains the API routes, controllers, database models/schema, and scheduling logic. The client contains the pages and components for management, roster views, and publication.

Update this section with the exact directory tree from the final repository if a reviewer needs file-level navigation.

## Future Improvements

- Add workload balancing and fairness objectives.
- Add more scheduling constraints, such as consecutive-day limits and shift preferences, if required by the business.
- Add explicit branch-and-bound upper-bound pruning if it is not already implemented.
- Add audit history for roster edits, publication, and unpublication.
- Add automated tests for large scheduling datasets and edge cases.
- Add role-based access control for managers, pod leads, and administrators.

## Repository

[Smart Roster Management System](https://github.com/Zoyakhan8/smart-roaster)
