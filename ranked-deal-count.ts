type Bid = 0 | 1
type BidCutoff = { bid: Bid; cutoff: number }

/**
 * Counts card assignments without replacement for nested pools. A card taken from a
 * smaller pool removes one choice from every larger pool.
 */
const nestedPoolPermutations = (pools: readonly number[]): number =>
  pools
    .slice()
    .sort((a, b) => a - b)
    .reduce((count, poolSize, assigned) => count * Math.max(0, poolSize - assigned), 1)

/** Picks the larger bid group to keep fixed so fewer bidders need to be expanded. */
const getMajorityBid = (bids: ReadonlyArray<{ bid: Bid }>): Bid => {
  const oneBidCount = bids.filter(({ bid }) => bid === 1).length
  const zeroBidCount = bids.length - oneBidCount
  return zeroBidCount > oneBidCount ? 0 : 1
}

/**
 * Counts the cards that fit one earlier bid after removing our held card.
 * Rank numbers up to and including the cutoff produce a bid of 1.
 */
const getPool = ({ bid, cutoff }: BidCutoff, heldRank: number, activeDeckSize: number): number => {
  const fullPool = activeDeckSize - 1
  const oneBidPool = cutoff - (heldRank <= cutoff ? 1 : 0)

  return bid === 1 ? oneBidPool : fullPool - oneBidPool
}

/** Counts the cards weaker than ours that fit one earlier bid. */
const getWinningPool = (
  { bid, cutoff }: BidCutoff,
  heldRank: number,
  fullWinningPool: number,
): number => {
  const oneBidPool = Math.max(0, cutoff - heldRank)

  return bid === 1 ? oneBidPool : fullWinningPool - oneBidPool
}

/** Counts assignments to the earlier bidders that fit all their bids. */
const countDeals = (
  bidCutoffs: readonly BidCutoff[],
  heldRank: number,
  activeDeckSize: number,
  majorityBid: Bid,
): number => {
  const pools = bidCutoffs
    .filter(({ bid }) => bid === majorityBid)
    .map((bidCutoff) => getPool(bidCutoff, heldRank, activeDeckSize))

  const otherBidPools = bidCutoffs
    .filter(({ bid }) => bid !== majorityBid)
    .map((bidCutoff) => getPool(bidCutoff, heldRank, activeDeckSize))

  return countDealsByInclusionExclusion(pools, otherBidPools, activeDeckSize - 1)
}

/** Counts assignments that fit the earlier bids and give every earlier bidder a weaker card. */
const countWinningDeals = (
  bidCutoffs: readonly BidCutoff[],
  heldRank: number,
  fullWinningPool: number,
  majorityBid: Bid,
): number => {
  const pools = bidCutoffs
    .filter(({ bid }) => bid === majorityBid)
    .map((bidCutoff) => getWinningPool(bidCutoff, heldRank, fullWinningPool))

  const otherBidPools = bidCutoffs
    .filter(({ bid }) => bid !== majorityBid)
    .map((bidCutoff) => getWinningPool(bidCutoff, heldRank, fullWinningPool))

  return countDealsByInclusionExclusion(pools, otherBidPools, fullWinningPool)
}

/**
 * The 0-bid and 1-bid pools can overlap without nesting. Keep one bid
 * group fixed. For each bidder in the other group, add the branch where
 * they can take any available card, then subtract the branch where their
 * card would produce the opposite bid.
 *
 * The wrong-bid pools nest with the fixed pools, so each completed branch
 * can be counted by multiplication. Each subtraction flips the signs
 * inside it. That adds back deals subtracted for two wrong bids, subtracts
 * those counted for three, and leaves exactly the deals that fit every bid.
 */
const countDealsByInclusionExclusion = (
  pools: readonly number[],
  otherBidPools: readonly number[],
  fullPool: number,
): number => {
  if (otherBidPools.length === 0) {
    return nestedPoolPermutations(pools)
  }

  const [pool, ...remainingOtherBidPools] = otherBidPools
  const complementaryPool = fullPool - pool

  return (
    countDealsByInclusionExclusion([...pools, fullPool], remainingOtherBidPools, fullPool) -
    countDealsByInclusionExclusion([...pools, complementaryPool], remainingOtherBidPools, fullPool)
  )
}

/** Counts ways to deal distinct cards from one shared pool to the later seats. */
const countOrderedDraws = (cardsLeft: number, playersLeft: number): number => {
  if (cardsLeft < playersLeft) {
    return 0
  }

  let count = 1
  for (let i = 0; i < playersLeft; i++) {
    count *= cardsLeft - i
  }

  return count
}

/**
 * Counts all deals that fit the bids and the subset we win, including later seats.
 * Ranks run from 1 (strongest) to `activeDeckSize` (weakest), including our held card.
 */
export const getCounts = (
  bidCutoffs: readonly BidCutoff[],
  heldRank: number,
  activeDeckSize: number,
  playersLeft: number,
): { total: number; wins: number } => {
  const majorityBid = getMajorityBid(bidCutoffs)
  const earlierBidderCount = bidCutoffs.length
  const cardsLeft = activeDeckSize - earlierBidderCount - 1
  const fullWinningPool = activeDeckSize - heldRank
  const safeCardsLeft = fullWinningPool - earlierBidderCount

  const total =
    countDeals(bidCutoffs, heldRank, activeDeckSize, majorityBid) *
    countOrderedDraws(cardsLeft, playersLeft)

  const wins =
    countWinningDeals(bidCutoffs, heldRank, fullWinningPool, majorityBid) *
    countOrderedDraws(safeCardsLeft, playersLeft)

  return {
    total,
    wins,
  }
}
