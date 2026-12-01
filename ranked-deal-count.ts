const nestedPoolPermutations = (pools: readonly number[]): number =>
  pools
    .slice()
    .sort((a, b) => a - b)
    .reduce((count, poolSize, assigned) => count * Math.max(0, poolSize - assigned), 1)

type Bid = 0 | 1
type BidCutoff = { bid: Bid; cutoff: number }

const getMajorityBid = (bids: ReadonlyArray<{ bid: Bid }>): Bid => {
  const oneBidCount = bids.reduce((sum, { bid }) => sum + bid, 0)
  const zeroBidCount = bids.length - oneBidCount
  return zeroBidCount > oneBidCount ? 0 : 1
}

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

const getPool = ({ bid, cutoff }: BidCutoff, heldRank: number, activeDeckSize: number): number => {
  const fullPool = activeDeckSize - 1
  const zeroBidPool = cutoff - (heldRank <= cutoff ? 1 : 0)

  return bid === 0 ? zeroBidPool : fullPool - zeroBidPool
}

const getWinningPool = ({ bid, cutoff }: BidCutoff, heldRank: number): number => {
  const fullWinningPool = heldRank - 1
  const zeroBidPool = Math.min(cutoff, fullWinningPool)

  return bid === 0 ? zeroBidPool : fullWinningPool - zeroBidPool
}

const countWinningDeals = (
  bidCutoffs: readonly BidCutoff[],
  heldRank: number,
  majorityBid: Bid,
): number => {
  const pools = bidCutoffs
    .filter(({ bid }) => bid === majorityBid)
    .map((bidCutoff) => getWinningPool(bidCutoff, heldRank))

  const otherBidPools = bidCutoffs
    .filter(({ bid }) => bid !== majorityBid)
    .map((bidCutoff) => getWinningPool(bidCutoff, heldRank))

  return countDealsByInclusionExclusion(pools, otherBidPools, heldRank - 1)
}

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

const getCounts = (
  bidCutoffs: readonly BidCutoff[],
  heldRank: number,
  activeDeckSize: number,
  playersLeft: number,
): { total: number; wins: number } => {
  const majorityBid = getMajorityBid(bidCutoffs)
  const earlierBidderCount = bidCutoffs.length
  const cardsLeft = activeDeckSize - earlierBidderCount - 1
  const safeCardsLeft = heldRank - earlierBidderCount - 1

  const total =
    countDeals(bidCutoffs, heldRank, activeDeckSize, majorityBid) *
    countOrderedDraws(cardsLeft, playersLeft)

  const wins =
    countWinningDeals(bidCutoffs, heldRank, majorityBid) *
    countOrderedDraws(safeCardsLeft, playersLeft)

  return {
    total,
    wins,
  }
}
