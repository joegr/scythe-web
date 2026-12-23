@iphone
Feature: The companion on an iPhone or iPad
  The app's first tab is a debate companion that works from the debater's cards on the device itself. They type what
  the other side said, a question, or what they believe, and choose what they need: an answer to it, what their cards
  say about it, or questions to ask in cross-examination.

  Finding the cards and writing the answer both happen on the device. It needs no connection, and nothing typed there
  is sent anywhere. The writing uses the language model built into iOS, so it needs a device with Apple Intelligence.
  Without it, the companion shows the closest lines from the cards.

  A card stays the author's exact words here too. The app puts the quotes in, never the model, and each opens its card
  at those words. Anything else the model puts in quote marks is checked against the cards.

  A signed-in member's device keeps a copy of the team's cards, which goes when they sign out or leave the team.

  These scenarios are the iPhone and iPad app's alone (joegr/scythe-ios), so the web's checks leave them out.

  @built @signed-in
  Scenario: An answer to what they said, from the team's cards
    Given the team has a card with the text "Soot from burning cities would block sunlight for a decade."
    When I type "Nuclear war would not change the climate" and choose "answer them"
    Then the answer quotes the card's exact words, underlined
    When I tap the quote
    Then the card opens at those words

  @built @signed-in
  Scenario: It works with no connection
    Given the device has a copy of the team's cards
    And the device is offline
    When I open the app
    Then it opens to the companion
    And I can choose "answer them", "ask my cards" or "cross-examine"

  @built @signed-in
  Scenario: Without a model to write, it shows the closest lines
    Given a device without Apple Intelligence
    When I type a claim and choose "answer them"
    Then I'm told why there is no written answer
    And I see the closest lines from the cards, each opening its card

  @built @signed-in
  Scenario: Words in quotes that no card has are pointed out
    When the answer has words in quote marks that aren't in the cards it was given
    Then I'm told they aren't a card's words

  @built
  Scenario: Cards from files, with no team
    Given I am not signed in
    When I choose "add card files" and pick a folder of card files
    Then the companion answers from those cards
    And they stay on the device until I remove them

  @built @signed-in
  Scenario: The copy of the team's cards goes with the member
    Given the device has a copy of the team's cards
    When I sign out
    Then the device has no copy of the team's cards
