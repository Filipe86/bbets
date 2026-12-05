export interface MatchPageRepository {
  fetchMatchPage(date: Date): Promise<string>;
}
