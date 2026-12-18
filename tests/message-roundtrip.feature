Feature: Bidirectional message round trip
  Scenario Outline: Invalid destinations do not append a message
    Given two enabled HTTP endpoints A and B
    When A sends "first accepted message" to B
    Then a submission to a "<mode>" destination returns <status> without changing the interaction

    Examples:
      | mode     | status |
      | unknown  | 404    |
      | disabled | 409    |

  Scenario: A and B exchange messages in one interaction
    Given two enabled HTTP endpoints A and B
    When A sends "hello from A" to B
    And B replies "hello from B" to A in the same interaction
    Then B receives A's message and A receives B's reply over HTTP
    And the interaction lists both messages in order
    And both messages can be read back with their exact content

  Scenario: An unreachable destination does not undo acceptance
    Given two enabled HTTP endpoints A and B
    And B's HTTP receiver becomes unreachable
    When A sends "persist even when unreachable" to B
    Then the accepted message can still be read back

  Scenario: Duplicate submissions create distinct messages
    Given two enabled HTTP endpoints A and B
    When A sends "same content" to B
    And A submits the same message again in the same interaction
    Then the interaction lists both messages in order
    And the duplicate submissions have distinct message IDs and identical content

  Scenario: Endpoint address updates affect the next delivery
    Given two enabled HTTP endpoints A and B
    When B's endpoint address is updated to a new HTTP receiver
    And A sends "new address" to B
    Then only B's new receiver receives the accepted message
