Feature: Running a tournament
  A team can hold a knockout tournament among its own members. Anyone on the team makes one from the timer page: a
  name, the resolution, a format (LD, PF or Policy) and who's in, from two entries to thirty-two. An entry is one
  debater in LD and two partners in PF and Policy. Scythe draws the bracket at random. When the entries don't fill it,
  some go through the first round without debating.

  Each match is a round like any other. One of its debaters starts it from the bracket, on the same timer, and teammates
  can follow its clock. When it's over they say who won as they save it, and the winner goes on. A match decided away
  from the timer can be written down on the bracket too.

  Only the match's debaters, whoever made the tournament and the team's admins can say who won. A result can be taken
  back until the next match is decided on it, and one that a debater wrote down can be changed only by whoever made the
  tournament or an admin. People decide; Scythe never judges a tournament.

  The bracket is tournaments/<n>.md in the team's record, and every result is saved with the name of who gave it.

  @built @two-debaters
  Scenario: A bracket is drawn from the team's members
    Given Ana and Ben are signed in to the team's evidence
    When Ana makes the tournament "Scrimmage <run>" in "LD" for the two of them
    Then the bracket has one match, a final between Ana and Ben
    And Ben finds "Scrimmage <run>" among the tournaments

  @built @two-debaters
  Scenario: A match is run on the timer and decides who goes on
    Given Ana and Ben are signed in to the team's evidence
    When Ana makes the tournament "Scrimmage <run>" in "LD" for the two of them
    And Ana starts the final on the timer
    Then the clock is on "Affirmative Constructive"
    When Ana ends the match, says Ben won and saves it
    Then the bracket says Ben won the tournament, with the saved round
    And within seconds Ben's bracket says so too

  @built @two-debaters
  Scenario: A result written down by mistake is taken back
    Given Ana and Ben are signed in to the team's evidence
    When Ana makes the tournament "Scrimmage <run>" in "LD" for the two of them
    And Ana says on the bracket that Ana won
    And Ana takes that back
    Then the final is still to be decided

  @built @two-debaters
  Scenario: Partners enter together
    Given Ana and Ben are signed in to the team's evidence
    When Ana sets up a tournament in "PF"
    Then each entry takes two partners
    And the bracket can't be drawn with only one entry

  @built @two-debaters
  Scenario: Only whoever made it can call it off
    Given Ana and Ben are signed in to the team's evidence
    When Ana makes the tournament "Scrimmage <run>" in "LD" for the two of them
    Then Ben can't call it off
    When Ana calls it off
    Then "Scrimmage <run>" is called off, and no match can be started
