// Finds the address phones on the home network can use to reach this computer.

const VIRTUAL_ADAPTER_RE = /vethernet|virtual|vmware|vbox|wsl|docker|tailscale|vpn|tun|tap|loopback|bluetooth/i;

function addressScore(name, address) {
    let score = 0;
    if (address.startsWith('192.168.')) {
        score = 30;
    }
    else if (address.startsWith('10.')) {
        score = 20;
    }
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) {
        score = 10;
    }
    return VIRTUAL_ADAPTER_RE.test(name) ? score - 25 : score;
}

/**
 * Picks the most likely home network IPv4 address.
 * @param {Record<string, { address: string, family: string, internal: boolean }[]>} interfaces from os.networkInterfaces()
 * @returns {string | null}
 */
export function pickLanAddress(interfaces) {
    let best = null;
    for (const [name, addresses] of Object.entries(interfaces)) {
        for (const entry of addresses ?? []) {
            if (entry.family !== 'IPv4' || entry.internal) {
                continue;
            }
            const score = addressScore(name, entry.address);
            if (!best || score > best.score) {
                best = { address: entry.address, score };
            }
        }
    }
    return best ? best.address : null;
}
