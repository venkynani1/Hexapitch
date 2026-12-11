# Default email templates

These are seeded into the database and editable in Admin → Communications → Templates. Placeholders use `{{name}}` syntax.

## Account activation (`activation`, system)

**Subject:** Welcome to HexaVerse, {{name}} — activate your account

```
Hi {{name}},

You have been selected for Segue at Hexaware, and your pre-onboarding journey starts now.

HexaVerse is your space to play, learn and meet your future colleagues before Day One.

Activate your account and set your password here (link valid for {{hours}} hours):
{{link}}

See you inside,
The Segue Engagement Team
```

## Password reset (`password_reset`, system)

**Subject:** Reset your HexaVerse password

```
Hi {{name}},

A password reset was requested for your HexaVerse account. Use this link within {{hours}} hours:
{{link}}

If you didn't request this, you can ignore this email.
```

## Event invitation (`event_invite`, recreational)

**Subject:** You're invited: {{title}}

```
Hi {{name}},

{{title}} is coming up on {{date}}.

{{summary}}

Join us: {{link}}
```

## Activity reminder (`event_reminder`, recreational)

**Subject:** Reminder: {{title}} starts {{when}}

```
Hi {{name}},

A quick reminder that {{title}} starts {{when}}.

Open it here: {{link}}
```

## General announcement (`announcement`, recreational)

**Subject:** {{title}}

```
Hi {{name}},

{{body}}

— HexaVerse
```

## Official onboarding communication (`official`, official)

**Subject:** [Official] {{title}}

```
Dear {{name}},

{{body}}

Regards,
Hexaware Segue Onboarding Team
```

## Congratulations (`congrats`, recreational)

**Subject:** Congratulations, {{name}}! 🎉

```
Hi {{name}},

{{body}}

Keep going — see what's next in HexaVerse: {{link}}
```

## Weekly engagement summary (`weekly_summary`, recreational)

**Subject:** Your HexaVerse week: {{xp}} XP earned

```
Hi {{name}},

This week you earned {{xp}} XP and joined {{activities}} activities. Coming up next: {{next}}.

{{link}}
```
