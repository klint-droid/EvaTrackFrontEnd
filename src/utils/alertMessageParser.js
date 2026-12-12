/**
 * Shared formatting and parsing utilities for separating the main alert message
 * from structured Evacuation Center Status information.
 */

export const CENTER_STATUS_HEADER = 'EVACUATION CENTER STATUS:';

export function computeCenterStatusMeta(center) {
    const capacity = Math.max(0, Number(center?.capacity) || 0);
    const occupancy = Math.max(0, Number(center?.current_occupancy) || 0);
    const available = Math.max(0, capacity - occupancy);
    const pct = capacity > 0 ? Math.min(100, Math.round((occupancy / capacity) * 100)) : 0;
    const rawOperational = String(center?.status || 'active').toLowerCase();

    let statusKey = 'available';
    let statusLabel = 'Available';

    if (rawOperational === 'inactive' || rawOperational === 'closed') {
        statusKey = 'inactive';
        statusLabel = 'Closed';
    } else if (rawOperational === 'full' || (capacity > 0 && occupancy >= capacity)) {
        statusKey = 'full';
        statusLabel = 'Full';
    } else if (pct >= 80) {
        statusKey = 'near_full';
        statusLabel = 'Near Full';
    }

    return {
        id: center?.evacuation_center_id ?? center?.id ?? center?.name,
        name: center?.name || 'Evacuation Center',
        occupancy,
        capacity,
        available,
        pct,
        statusKey,
        statusLabel,
    };
}

/**
 * Formats selected evacuation centers into a clean, structured plain-text block
 * suitable for SMS, Push, and clean UI parsing.
 */
export function buildCenterStatusBlock(centers = []) {
    if (!Array.isArray(centers) || centers.length === 0) return '';

    const lines = centers.map((c) => {
        const meta = computeCenterStatusMeta(c);
        return `• ${meta.name} — ${meta.occupancy}/${meta.capacity} occupied | ${meta.available} available | ${meta.statusLabel}`;
    });

    return `${CENTER_STATUS_HEADER}\n${lines.join('\n')}`;
}

/**
 * Combines the main alert directive with the structured evacuation center status block.
 */
export function composeAlertPayloadMessage(mainMessage, includeCenterStatus, selectedCenters = []) {
    const trimmedMain = String(mainMessage || '').trim();
    if (!includeCenterStatus || !selectedCenters.length) {
        return trimmedMain;
    }

    const statusBlock = buildCenterStatusBlock(selectedCenters);
    if (!statusBlock) return trimmedMain;
    return trimmedMain ? `${trimmedMain}\n\n${statusBlock}` : statusBlock;
}

/**
 * Parses a stored alert message into:
 *  - mainMessage: clean primary alert directive (without appended metadata or center status)
 *  - centerStatuses: array of structured center status objects
 *
 * Supports both the new structured bullet format and legacy inline `CENTER STATUS:` strings.
 */
export function parseAlertMessage(rawMessage = '') {
    if (!rawMessage) {
        return { mainMessage: '', centerStatuses: [] };
    }

    // Strip auto-appended metadata footer first
    let body = String(rawMessage)
        .split('\n\nAs of ')[0]
        .split('\n\nEvent:')[0]
        .split('\n\nCenter:')[0]
        .split('\n\nCenters:')[0]
        .split('\n\nLink:')[0]
        .split('\n\nhttp')[0]
        .trim();

    // 1. New structured format: "EVACUATION CENTER STATUS:\n• Name — X/Y occupied | Z available | Status"
    const structuredIdx = body.indexOf(CENTER_STATUS_HEADER);
    if (structuredIdx !== -1) {
        const mainMessage = body.slice(0, structuredIdx).trim();
        const block = body.slice(structuredIdx + CENTER_STATUS_HEADER.length).trim();
        const lines = block
            .split('\n')
            .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
            .filter(Boolean);

        const centerStatuses = lines.map((line, idx) => {
            const match = line.match(
                /^(.+?)\s*[—–-]\s*(\d+)\s*\/\s*(\d+)\s*occupied\s*\|\s*(\d+)\s*available\s*\|\s*(.+)$/i
            );
            if (match) {
                const name = match[1].trim();
                const occupancy = Number(match[2]);
                const capacity = Number(match[3]);
                const available = Number(match[4]);
                const rawStatus = match[5].trim();
                const pct = capacity > 0 ? Math.min(100, Math.round((occupancy / capacity) * 100)) : 0;
                const lower = rawStatus.toLowerCase();
                const statusKey = lower.includes('closed') || lower.includes('inactive')
                    ? 'inactive'
                    : lower.includes('near')
                    ? 'near_full'
                    : lower.includes('full')
                    ? 'full'
                    : 'available';

                return {
                    id: `${name}-${idx}`,
                    name,
                    occupancy,
                    capacity,
                    available,
                    pct,
                    statusKey,
                    statusLabel: rawStatus,
                };
            }
            return {
                id: `line-${idx}`,
                name: line,
                occupancy: null,
                capacity: null,
                available: null,
                pct: null,
                statusKey: 'available',
                statusLabel: 'Active',
            };
        });

        return { mainMessage, centerStatuses };
    }

    // 2. Legacy format: "CENTER STATUS: Name (0% occupied, space available), ..."
    const legacyMarker = 'CENTER STATUS:';
    const legacyIdx = body.indexOf(legacyMarker);
    if (legacyIdx !== -1) {
        const mainMessage = body.slice(0, legacyIdx).trim();
        const rawList = body.slice(legacyIdx + legacyMarker.length).trim().replace(/\.$/, '');
        const items = rawList
            .split(/\),\s*/)
            .map((part) => part.trim())
            .filter(Boolean);

        const centerStatuses = items.map((item, idx) => {
            const cleanItem = item.endsWith(')') ? item : `${item})`;
            const match = cleanItem.match(/^(.+?)\s*\((\d+)%\s*occupied(?:,\s*([^)]+))?\)$/i);
            if (match) {
                const name = match[1].trim();
                const pct = Number(match[2]);
                const desc = (match[3] || '').trim().toLowerCase();
                const statusKey = desc.includes('near')
                    ? 'near_full'
                    : desc.includes('full') || pct >= 100
                    ? 'full'
                    : 'available';
                const statusLabel = statusKey === 'full' ? 'Full' : statusKey === 'near_full' ? 'Near Full' : 'Available';
                return {
                    id: `${name}-${idx}`,
                    name,
                    occupancy: null,
                    capacity: null,
                    available: null,
                    pct,
                    statusKey,
                    statusLabel,
                };
            }
            return {
                id: `legacy-${idx}`,
                name: item.replace(/\)$/, ''),
                occupancy: null,
                capacity: null,
                available: null,
                pct: null,
                statusKey: 'available',
                statusLabel: 'Active',
            };
        });

        return { mainMessage, centerStatuses };
    }

    return { mainMessage: body, centerStatuses: [] };
}
