Feature: Finding the best quote
  A game made of the team's own evidence, and the quickest way to teach Scythe how the team cuts. Every card cut
  from an article already holds a round: its tag is the claim, and its words are one debater's cut. Play shows the
  claim over whole sentences of the article around those words, without saying where they are. The debater drags
  across the words that prove the claim best, and only then sees where the card and their teammates cut it.

  Two people who land on the same words without seeing each other's have settled the quote ("the same" is at least
  70% of the words shared). When cuts differ, each debater chooses the one they'd read in a round, and someone
  else's cut chosen over your own is a second vote for it. Cards cut near each other share a passage, so a text is
  read once and cut for every claim in it. A claim the passage states outright isn't played, and neither is a card
  that is nearly the whole of its article: there'd be nothing to find.

  Then the quote is narrowed: underline, highlight and emphasis, one after the other, on Scythe's usual keys. When
  the quote agrees with the card's and nobody has marked the card, the marks go on it, as one save by the debater
  who made them. A card that's already marked never changes: the marks are kept beside it, and compared.

  In between, Scythe asks about its own guesses: keep one and it's the card's mark, drop it and Scythe won't offer
  it on that card again. The guesses come from the team's trained model; before there is one, from spaCy's parser;
  and from paper, the marks a scan read but wasn't sure of.

  Every cut, mark and answer is a stretch of spaCy tokens. The settled quotes come out as Prodigy JSON lines (label
  "quote", spans key "cut"). Who chose what stays on the team's server, never in a card's file. There are no points,
  ranks or streaks: the field of texts is what's left to do, and the undertaker mows what's done.

  Background:
    Given a teammate cut "if it is of such a nature that it requires you to be the agent of injustice to another, then I say, break the law." from an essay, tagged "A law that makes you do wrong should be broken"
    And I am another debater on the team

  @built @signed-in
  Scenario: The passage doesn't give the cut away
    When I open the field and pick the essay
    Then I see the claim "A law that makes you do wrong should be broken"
    When I start on it
    Then the text has the card's words, and nothing shows where they are

  @built @signed-in
  Scenario: Cutting the same words as a teammate settles the quote
    When I play the essay's claim
    And I drag across "it requires you to be the agent of injustice to another, then I say, break the law."
    And I cut it
    Then I see that my teammate and I agree
    And the quote counts as settled by 2

  @built @signed-in
  Scenario: Different cuts, and a choice between them
    When I play the essay's claim
    And I drag across "Let your life be a counter-friction to stop the machine."
    And I cut it
    Then I see "You cut it differently"
    And the quote isn't settled
    When I choose my teammate's cut
    Then the quote counts as settled by 2

  @built @signed-in
  Scenario: Marks on an agreed quote go on a card nobody had marked
    When I play the essay's claim
    And I drag across "if it is of such a nature that it requires you to be the agent of injustice to another, then I say, break the law."
    And I cut it
    And I go on to mark it
    And I drag across "requires you to be the agent of injustice"
    And I go on to "highlight"
    And I drag across "break the law"
    And I say that's everything
    Then I see "yours are on it now"
    And the card in git has a "underline" span over "requires you to be the agent of injustice"
    And the card in git has a "highlight" span over "break the law"
    And the latest commit to the card reads "mark 2 places (#<n>)"
    And the latest commit to the card is by the other debater

  @built @signed-in
  Scenario: A card already marked stays as it is
    Given the card has a "highlight" span over "I say"
    When I play the essay's claim
    And I drag across "if it is of such a nature that it requires you to be the agent of injustice to another, then I say, break the law."
    And I cut it
    And I go on to mark it
    And I go on to "highlight"
    And I drag across "break the law"
    And I say that's everything
    Then I see "The card is already marked"
    And the card in git has no "highlight" span over "break the law"

  @built @signed-in
  Scenario: Nothing here proves it
    When I play the essay's claim
    And I say nothing here proves it
    Then I see "Here’s what was cut"
    When I choose none of them
    Then the quote isn't settled

  @built @signed-in
  Scenario: Keep a guess, drop a guess
    When I judge Scythe's guesses
    And I keep the first one
    Then its words are marked on their card
    When I drop the next one
    Then Scythe doesn't ask about it again

  @built @signed-in
  Scenario: The team page shows what's settled, and hands it to spaCy
    Given I have cut the claim on the same words as my teammate
    When I open the team page
    Then I see the claim settled, with 2 behind it
    And the settled quotes download as one "quote" span over the agreed words
