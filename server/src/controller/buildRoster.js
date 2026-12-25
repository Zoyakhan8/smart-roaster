const weekConversion = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
];

export const buildDailyRequirements = (dates, rules, exceptions) => {
    const processMap = new Map();

    rules.forEach((rule) => {
        if (!processMap.has(rule.brandProcessId)) {
            processMap.set(rule.brandProcessId, {
                brandProcessId: rule.brandProcessId,
                brand: rule.brand,
                process: rule.process,
                defaultMinimumStaff: rule.defaultMinimumStaff,
                weeklyRules: []
            });
        }

        if (rule.dayOfWeek) {
            processMap.get(rule.brandProcessId).weeklyRules.push(rule);
        }
    });

    return dates.map((date) => {
        const [year, month, day] = date.split("-").map(Number);
        const dateObject = new Date(year, month - 1, day);
        const dayOfWeek = weekConversion[dateObject.getDay()];

        const requirements = [];

        for (const process of processMap.values()) {
            const exception = exceptions.find(
                (item) =>
                    item.brandProcessId === process.brandProcessId &&
                    item.date === date
            );

            const weeklyRule = process.weeklyRules.find(
                (rule) => rule.dayOfWeek === dayOfWeek
            );

            if (exception) {
                if (!exception.isOperating) continue;

                requirements.push({
                    brandProcessId: process.brandProcessId,
                    brand: process.brand,
                    process: process.process,
                    minimumStaff:
                        exception.minimumStaff ??
                        weeklyRule?.minimumStaff ??
                        process.defaultMinimumStaff
                });

                continue;
            }

            if (weeklyRule?.isOperating) {
                requirements.push({
                    brandProcessId: process.brandProcessId,
                    brand: process.brand,
                    process: process.process,
                    minimumStaff: weeklyRule.minimumStaff
                });
            }
        }

        return { date, requirements };
    });
};
