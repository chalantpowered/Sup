const Terms = (function () {
  const Size = function (Bytes) {
    return Bytes >= 1048576 ? Math.round(Bytes / 1048576) + " MB" : Math.round(Bytes / 1024) + " KB";
  };

  const Sections = function (Limits, Version) {
    return [
      {
        Title: "What Sup Is",
        Body: [
          "Sup is a messaging app made by Chalant: DMs, GCs of up to " + Limits.Members + " people, Sup General (one chat everyone is in), Sups (photos that open once), voice calls, files and contacts. This is version " + Version + ". It is early and changes often.",
          "Creating an account means you agree to these Terms. If you do not, do not use Sup."
        ]
      },
      {
        Title: "Your Account",
        Body: [
          "You sign in with a username and a password. Usernames are 3 to 20 letters, numbers or underscores, and each one belongs to one account. There is no password reset, so keep your password safe. You must be at least 13, or older where the law requires it.",
          "You are responsible for what happens on your account. Do not pretend to be someone else, and do not make new accounts to get around a block or a ban."
        ]
      },
      {
        Title: "Your Content",
        Body: [
          "What you send is yours. You let Sup store it and deliver it to the people you sent it to, and nothing more. Messages can be up to " + Limits.Text + " characters, and files up to " + Size(Limits.File) + " each, with at most " + Limits.Files + " files on one message.",
          "Only send what you have the right to share."
        ]
      },
      {
        Title: "Be Decent",
        Body: [
          "No harassment, threats, hate, spam, or sharing other people's private information. Anything that sexualizes minors means an instant, permanent ban and a report.",
          "Do not try to break Sup, get around its limits, or flood it. Sup refuses some words and pictures automatically; that filter is not perfect and does not make anything else okay."
        ]
      },
      {
        Title: "Privacy",
        Body: [
          "Sup keeps what it needs to work: your username, name, bio and picture, your messages, files, reactions and Sups, who is in which chat, your contacts and blocks, when you were last online, and which version of these Terms you agreed to. No ads, no selling your data, no analytics.",
          "Sup is not end-to-end encrypted. The people in a chat can read it, and so can whoever runs Sup. Do not send passwords, card numbers, or anything you could not stand to have read."
        ]
      },
      {
        Title: "Deleting",
        Body: [
          "Deleting a message clears it for everyone and leaves a note that it was deleted. A Sup is gone once everyone it was sent to has opened it. Anything someone already saw, saved or screenshotted is out of your hands."
        ]
      },
      {
        Title: "Blocks And Moderation",
        Body: [
          "You can block anyone; they can no longer message you. A GC's owner can remove people and delete messages in it. Sup's admins can remove anything or anyone that breaks these Terms, and they can get it wrong."
        ]
      },
      {
        Title: "Changes",
        Body: [
          "Sup updates itself, so features and these Terms can change without you doing anything. Sup can also be reset, and accounts and messages may not carry over. Do not keep the only copy of anything here.",
          "Using Sup after an update means you accept the Terms that came with it."
        ]
      },
      {
        Title: "No Promises",
        Body: [
          "Sup comes as it is, with no guarantee that it always works or keeps your data. As far as the law allows, Chalant is not liable for lost data or for what happens because you used Sup. You can stop using Sup at any time, and accounts that break these Terms can be removed."
        ]
      }
    ];
  };

  const Plain = function (Limits, Version) {
    const Lines = ["Sup Terms Of Service", "Version " + Version, ""];
    Sections(Limits, Version).forEach(function (Part) {
      Lines.push(Part.Title.toUpperCase(), "");
      Part.Body.forEach(function (Line) { Lines.push(Line, ""); });
    });
    return Lines.join("\n");
  };

  return { Sections: Sections, Plain: Plain, Size: Size };
})();

if (typeof module !== "undefined") module.exports = Terms;
