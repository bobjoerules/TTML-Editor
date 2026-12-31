export interface LaneInterval {
	id: string;
	startTime: number;
	endTime: number;
	isBG?: boolean;
}

export interface LaneAssignment {
	laneIndex: number;
	laneCount: number;
}

function assignGroupLanes(items: LaneInterval[]): Map<string, LaneAssignment> {
	const result = new Map<string, LaneAssignment>();
	if (items.length === 0) return result;

	const sorted = [...items].sort((a, b) => {
		if (a.startTime !== b.startTime) return a.startTime - b.startTime;
		if (a.endTime !== b.endTime) return a.endTime - b.endTime;
		return a.id.localeCompare(b.id);
	});

	// Partition into connected overlap clusters so non-overlapping lines elsewhere
	// in the view keep their full half height.
	let cluster: LaneInterval[] = [];
	let clusterMaxEnd = -Infinity;

	const flushCluster = () => {
		if (cluster.length === 0) return;
		if (cluster.length === 1) {
			result.set(cluster[0].id, { laneIndex: 0, laneCount: 1 });
			cluster = [];
			return;
		}

		const laneEnds: number[] = [];
		const assigned = new Map<string, number>();

		for (const item of cluster) {
			let chosenLane = -1;
			for (let lane = 0; lane < laneEnds.length; lane++) {
				if (laneEnds[lane] <= item.startTime) {
					chosenLane = lane;
					break;
				}
			}
			if (chosenLane === -1) {
				chosenLane = laneEnds.length;
				laneEnds.push(item.endTime);
			} else {
				laneEnds[chosenLane] = item.endTime;
			}
			assigned.set(item.id, chosenLane);
		}

		const laneCount = Math.max(1, laneEnds.length);
		for (const item of cluster) {
			result.set(item.id, {
				laneIndex: assigned.get(item.id) ?? 0,
				laneCount,
			});
		}
		cluster = [];
	};

	for (const item of sorted) {
		if (cluster.length === 0 || item.startTime < clusterMaxEnd) {
			cluster.push(item);
			if (item.endTime > clusterMaxEnd) {
				clusterMaxEnd = item.endTime;
			}
		} else {
			flushCluster();
			cluster.push(item);
			clusterMaxEnd = item.endTime;
		}
	}
	flushCluster();

	return result;
}

/**
 * Computes vertical sub-lane assignments separately for main and background vocals
 * so overlapping lines within the same vocal track share that half vertically.
 */
export function computeSpectrogramLaneLayout(
	lines: LaneInterval[],
): Map<string, LaneAssignment> {
	const mainLines: LaneInterval[] = [];
	const bgLines: LaneInterval[] = [];

	for (const line of lines) {
		if (line.endTime <= line.startTime) continue;
		if (line.isBG) {
			bgLines.push(line);
		} else {
			mainLines.push(line);
		}
	}

	const combined = new Map<string, LaneAssignment>();
	for (const [id, assignment] of assignGroupLanes(mainLines)) {
		combined.set(id, assignment);
	}
	for (const [id, assignment] of assignGroupLanes(bgLines)) {
		combined.set(id, assignment);
	}
	return combined;
}
