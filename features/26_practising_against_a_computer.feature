Feature: Practising against the computer
  A debater with no one to debate can still have a round. On the timer page they start a practice round: they choose
  the resolution, the format (a short one, a two-speech one, LD or PF) and their side, and the computer takes the
  other. It argues from the team's own cards. The debater types each turn, or speaks it where the practice service has
  a voice and ears. When the round ends the computer says who it thinks won, unless they asked it not to.

  A card stays the author's exact words. Every quote the computer reads from a card is checked against that card, and
  one that is the card's words is underlined and opens the card there. Any other is left as plain words, linked to
  nothing. The check runs again on the team's own server when the round is saved.

  Practice needs a language model, and a team's server has none. The rounds run on a shared practice service, beside
  scanning and the live clock. Starting one is the only time a team's cards are sent to it: the resolution and the
  cards that fit it go there, and to the company whose model writes the computer's side. The page says so, and names
  the company, before the debater starts. The service forgets the round once it's saved or let go. A team whose server
  isn't set up for it is never offered practice, and nothing else changes for them.

  A saved round is rounds/<n>.md in the team's record, like one the timer kept: its speeches and their times, what was
  said in it, the decision, and the debater's notes.

  Background:
    Given I am signed in to the team's evidence
    And a card "Blocked sunlight <run>" with the text "Soot from burning cities would block sunlight for a decade."

  @built @signed-in @practice
  Scenario: Practice is offered on the timer, and says where the cards go
    When I open the timer
    And I go to practise against the computer
    Then I can choose the format, my side and whether the computer judges
    And I'm told that the team's cards that fit are sent to the practice service, before I start

  @built @signed-in @practice
  Scenario: The computer argues from the team's cards
    When I start a practice round as the "Negative"
    Then the computer speaks first, as the "Affirmative"
    And its quotes from the team's cards are underlined, and each opens its card at those words

  @built @signed-in @practice
  Scenario: The debater takes their turns
    When I start a practice round as the "Affirmative"
    Then it's my turn, with the cards that fit beside it
    When I say "The evidence is plain. “Soot from burning cities would block sunlight for a decade” [#<n>]. Vote for us."
    Then my speech is in the round, with that line opening the card
    And the computer answers

  @built @signed-in @practice
  Scenario: A turn half written survives a reload
    When I start a practice round as the "Affirmative"
    And I write "Half a thought" without saying it
    And I reload the page
    Then it's still my turn, with "Half a thought" written

  @built @signed-in @practice
  Scenario: The round is saved to the team's record, with what was said
    When I start a practice round as the "Affirmative"
    And I say "The evidence is plain. “Soot from burning cities would block sunlight for a decade” [#<n>]. Vote for us."
    And I end the practice round
    And I save it as "Practice <run>" with the notes "Weigh earlier next time"
    Then the team's record has the practice round, with my speech and its line read from the card
    And "Practice <run>" is among the saved rounds, and reads as it was said

  @built @signed-in @practice
  Scenario: A round let go leaves nothing behind
    When I start a practice round as the "Affirmative"
    And I end the practice round
    And I let it go
    Then I can start another practice round
    And the practice service has forgotten the round
