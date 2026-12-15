export interface DemographicLookupItem {
    id?: number | string;
    gender_id?: number | string;
    key?: string;
    label?: string;
    gender_label?: string;
}

export interface AgeInfo {
    age: number;
    isSenior: boolean;
    isChild: boolean;
}

/**
 * Compute full years elapsed since birthDate, or null if invalid/future.
 */
export function calculateAgeFromBirthDate(birthDate?: string | null): number | null {
    if (!birthDate) return null;
    const dob = new Date(birthDate);
    if (Number.isNaN(dob.getTime())) return null;

    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }

    return age >= 0 ? age : null;
}

/**
 * Return structured age and auto-vulnerability flags (Child < 18, Senior >= 60).
 */
export function getAgeInfo(
    birthDate?: string | null,
    ageCalculator: (value: string) => number | string | null = calculateAgeFromBirthDate
): AgeInfo | null {
    if (!birthDate) return null;
    const rawAge = ageCalculator(birthDate);
    if (rawAge === null || rawAge === '—' || rawAge === '') return null;
    const age = typeof rawAge === 'number' ? rawAge : Number(rawAge);
    if (Number.isNaN(age) || age < 0) return null;

    return {
        age,
        isSenior: age >= 60,
        isChild: age < 18,
    };
}

/**
 * Determine whether a selected gender ID resolves to Male using lookup rows (with ID "1" fallback).
 */
export function isMaleGender(
    genderId: number | string | null | undefined,
    genders: DemographicLookupItem[] = []
): boolean {
    if (genderId === null || genderId === undefined || genderId === '') return false;
    const matched = genders.find(
        (g) => String(g.id ?? g.gender_id) === String(genderId)
    );
    if (matched) {
        return /^male$/i.test(String(matched.label || matched.gender_label || matched.key || '').trim());
    }
    return String(genderId) === '1';
}

export function isSeniorGroup(group: DemographicLookupItem): boolean {
    return Number(group.id) === 1 || /elderly|senior/i.test(`${group.key || ''} ${group.label || ''}`);
}

export function isChildGroup(group: DemographicLookupItem): boolean {
    return Number(group.id) === 2 || /child|minor/i.test(`${group.key || ''} ${group.label || ''}`);
}

export function isPregnantGroup(group: DemographicLookupItem): boolean {
    return Number(group.id) === 4 || /pregnant/i.test(`${group.key || ''} ${group.label || ''}`);
}

/**
 * Synchronize age-derived (Child/Senior) and gender-restricted (Pregnant) vulnerable group IDs.
 */
export function syncVulnerableGroupIds(
    currentIds: Array<number | string>,
    groups: DemographicLookupItem[] | undefined,
    options: { isSenior: boolean; isChild: boolean; isMale: boolean }
): Array<number | string> {
    if (!groups?.length) return currentIds;

    const seniorGroup = groups.find(isSeniorGroup);
    const childGroup = groups.find(isChildGroup);
    const pregnantGroup = groups.find(isPregnantGroup);

    let nextIds = currentIds.filter(
        (id) =>
            id !== seniorGroup?.id &&
            id !== childGroup?.id &&
            !(options.isMale && id === pregnantGroup?.id)
    );

    if (options.isSenior && seniorGroup?.id !== undefined) {
        nextIds = [...nextIds, seniorGroup.id];
    }
    if (options.isChild && childGroup?.id !== undefined) {
        nextIds = [...nextIds, childGroup.id];
    }

    return nextIds;
}
