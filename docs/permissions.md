# Who sees what

radiona is built so that a client can be given access without any risk of
seeing internal work. Every read and every change is checked on the server, by
the same rules, whether it comes from a page, an API call or the live editor.
Hiding a button is never the only protection.

## People in the workspace

| Role       | Can do                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------- |
| **Owner**  | Everything, including email and storage settings. The person who installed radiona.           |
| **Admin**  | Everything except deleting the workspace and changing email or storage secrets.               |
| **Member** | Works on the projects they have been added to. Sees nothing of other projects.                |
| **Client** | Signs in to the portal. Sees only what is shared with them, on projects they were invited to. |

Owners and admins also handle money: rates, time reports and invoices.

On each project, team members are a **Lead** or a **Member**, and can be given a
title such as "Art director". The title is for display; access comes from the
role.

A lead can do everything on the project, including adding people. What a
member may do is set per person on the project's **Team** page, by an owner,
an admin or a lead:

| Permission                | Without it                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| **Edit**                  | Reads documents, tasks and files, changes nothing.                                          |
| **Share with the client** | Can't set a document to Client or Public, publish it, or show a task or file in the portal. |
| **Delete**                | Can't archive or delete documents, tasks and files.                                         |
| **See everyone's time**   | Sees only the hours they logged themselves.                                                 |
| **Invite people**         | Can't add teammates or invite clients to the project.                                       |

New members get everything except inviting. The server checks each of these on
every request, the live editor included.

## Assigning people to a client or a project

Owners and admins see every client. A team member sees only what they're
assigned to, in one of two ways:

- **To a project**, on the project's **Team** tab. They see that project and its
  client, and nothing else of that client.
- **To a whole client**, in the **Team** section of the client's page (owners and
  admins). They join every project of that client, including projects created
  later, as a member or a lead. Removing them takes them off all of its projects;
  radiona refuses while they're the only lead somewhere.

Per-project choices still apply: someone assigned to a client can be made a
lead, or given fewer rights, on any one project.

## The four visibility steps

Every document has one of four levels. Moving it up shows it to more people.

1. **Private**: only its author. Only the author can make a document private.
2. **Internal**: everyone on the project team. This is where new documents start.
3. **Client**: the team, plus the client's people in their portal.
4. **Public**: anyone with the link, after you publish it. You can add a
   password and an expiry date.

Tasks and files are internal unless you share them: a task has a
**Visible to the client** switch, and a file has **Share with client**.

## What a client can do

In the portal, a client can read the documents, tasks and files shared with
them and comment on them. They cannot see internal or private documents, other
projects, tracked time, invoices or the team's settings.

If a client tries to open something they may not see, even by typing its
address, radiona answers exactly as if it did not exist.

## Mentions follow the same rules

When you type **@** in a comment, radiona only suggests people who can read
that comment. A client is never notified about a thread they could not open.

## Code, invoices and the API

- **Linked repositories** (the project's **Code** tab) are for the team only.
  Anyone who can edit the project links and unlinks them; the owner holds the
  GitHub token. A client sees code only where you placed an excerpt in a
  document they can read.
- **Invoices in a document** show everything to owners and admins. A client
  sees one only on a Client or Public page, only once it is sent, and only if
  it is addressed to them. **Time reports** show everything to whoever sees the
  project's time; a client gets hour totals without names or rates. A public
  link never shows either. See [Documents](./documents.md).
- **API tokens** act as the person who made them: same projects, same
  visibility, same roles. A read-only token can't change anything. The owner can
  revoke anyone's token. See [API and MCP](./api.md).
