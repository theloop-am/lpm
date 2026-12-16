// -*- mode: Bluespec; -*-

// lpm Work Graph & LOOP Invariant Specification
//
// Models the core graph and readiness semantics enforced by lpm:
//   1. Work item lifecycle states (Open, InProgress, Done, Cancelled, Deferred)
//   2. Acyclic parent and blockedBy relations
//   3. LOOP hierarchy invariant: a Spike never owns a Task as a child
//   4. Readiness: an Open item with no unresolved blockers and no Deferred/Cancelled parent

module lpm {
  type ItemId = str

  type ItemKind =
    | Epic
    | Spike
    | Task

  type ItemState =
    | Open
    | InProgress
    | Done
    | Cancelled
    | Deferred

  type ItemRecord = {
    kind: ItemKind,
    state: ItemState,
    hasParent: bool,
    parentId: ItemId,
    blockedBy: Set[ItemId],
  }

  val IDS: Set[ItemId] = Set("E1", "S1", "T1", "T2")

  var items: ItemId -> ItemRecord

  pure def isResolved(state: ItemState): bool =
    state == Done or state == Cancelled

  pure def isParentBlocking(state: ItemState): bool =
    state == Deferred or state == Cancelled

  pure def isReadyItem(graph: ItemId -> ItemRecord, id: ItemId): bool = {
    val rec = graph.get(id)
    val blockersResolved = rec.blockedBy.forall(b =>
      b.in(graph.keys()) and isResolved(graph.get(b).state)
    )
    val parentAllows =
      if (not(rec.hasParent)) true
      else rec.parentId.in(graph.keys()) and not(isParentBlocking(graph.get(rec.parentId).state))
    rec.state == Open and blockersResolved and parentAllows
  }

  pure def readySet(graph: ItemId -> ItemRecord): Set[ItemId] =
    graph.keys().filter(id => isReadyItem(graph, id))

  pure def reachesBlocked(graph: ItemId -> ItemRecord, start: ItemId, target: ItemId): bool = {
    val step1 = if (start.in(graph.keys())) graph.get(start).blockedBy else Set()
    val step2 = step1.fold(Set(), (acc, n) =>
      if (n.in(graph.keys())) acc.union(graph.get(n).blockedBy) else acc
    )
    val step3 = step2.fold(Set(), (acc, n) =>
      if (n.in(graph.keys())) acc.union(graph.get(n).blockedBy) else acc
    )
    target.in(step1) or target.in(step2) or target.in(step3)
  }

  action init = {
    items' = Map(
      "E1" -> { kind: Epic, state: Open, hasParent: false, parentId: "", blockedBy: Set() },
      "S1" -> { kind: Spike, state: Open, hasParent: true, parentId: "E1", blockedBy: Set() },
      "T1" -> { kind: Task, state: Open, hasParent: true, parentId: "E1", blockedBy: Set("S1") },
      "T2" -> { kind: Task, state: Open, hasParent: true, parentId: "E1", blockedBy: Set("T1") },
    )
  }

  action transitionState(id: ItemId, nextState: ItemState): bool = all {
    id.in(items.keys()),
    val cur = items.get(id)
    items' = items.set(id, { ...cur, state: nextState }),
  }

  action addBlocker(id: ItemId, blocker: ItemId): bool = all {
    id.in(items.keys()),
    blocker.in(items.keys()),
    id != blocker,
    not(reachesBlocked(items, blocker, id)),
    val cur = items.get(id)
    items' = items.set(id, { ...cur, blockedBy: cur.blockedBy.union(Set(blocker)) }),
  }

  action reparent(child: ItemId, nextParent: ItemId): bool = all {
    child.in(items.keys()),
    nextParent.in(items.keys()),
    child != nextParent,
    // LOOP invariant: Spike is never a parent of a Task
    not(items.get(child).kind == Task and items.get(nextParent).kind == Spike),
    // Avoid trivial 2-node parent cycle
    not(items.get(nextParent).hasParent and items.get(nextParent).parentId == child),
    items' = items.set(child, { ...items.get(child), hasParent: true, parentId: nextParent }),
  }

  action step = any {
    nondet id = IDS.oneOf()
    nondet st = Set(Open, InProgress, Done, Cancelled, Deferred).oneOf()
    transitionState(id, st),
    nondet id = IDS.oneOf()
    nondet b = IDS.oneOf()
    addBlocker(id, b),
    nondet c = IDS.oneOf()
    nondet p = IDS.oneOf()
    reparent(c, p),
  }

  val noSelfParent: bool =
    items.keys().forall(id =>
      not(items.get(id).hasParent and items.get(id).parentId == id)
    )

  val noSelfBlock: bool =
    items.keys().forall(id =>
      not(id.in(items.get(id).blockedBy))
    )

  val noBlockCycle: bool =
    items.keys().forall(id =>
      not(reachesBlocked(items, id, id))
    )

  val spikeNeverParentOfTask: bool =
    items.keys().forall(id => {
      val rec = items.get(id)
      if (rec.kind == Task and rec.hasParent and rec.parentId.in(items.keys()))
        items.get(rec.parentId).kind != Spike
      else
        true
    })

  val readyItemsHaveNoUnresolvedBlockers: bool =
    readySet(items).forall(id =>
      items.get(id).blockedBy.forall(b => isResolved(items.get(b).state))
    )

  val resolvedItemsNeverReady: bool =
    items.keys().forall(id =>
      if (isResolved(items.get(id).state)) not(id.in(readySet(items))) else true
    )

  val safetyInvariants: bool = all {
    noSelfParent,
    noSelfBlock,
    noBlockCycle,
    spikeNeverParentOfTask,
    readyItemsHaveNoUnresolvedBlockers,
    resolvedItemsNeverReady,
  }

  run completingSpikeUnblocksTaskTest = {
    init
      .then(all {
        assert(not("T1".in(readySet(items)))),
        assert("S1".in(readySet(items))),
        transitionState("S1", Done),
      })
      .then(all {
        assert("T1".in(readySet(items))),
        assert(not("T2".in(readySet(items)))),
        transitionState("T1", Done),
      })
      .then(all {
        assert("T2".in(readySet(items))),
        assert(safetyInvariants),
        items' = items,
      })
  }

  run deferredParentHidesChildFromReadyTest = {
    init
      .then(transitionState("S1", Done))
      .then(all {
        assert("T1".in(readySet(items))),
        transitionState("E1", Deferred),
      })
      .then(all {
        assert(not("T1".in(readySet(items)))),
        assert(safetyInvariants),
        items' = items,
      })
  }
}
