const Terms = (function () {
  const Size = function (Bytes) {
    return Bytes >= 1048576 ? Math.round(Bytes / 1048576) + " MB" : Math.round(Bytes / 1024) + " KB";
  };

  const Sections = function (Limits, Version) {
    return [
      {
        Title: "What Sup Is",
        Body: [
          "Sup is a messaging service made by Chalant. It has direct messages, group chats of up to " + Limits.Members + " people, Servers with channels, Forums, Stacks (articles), and a Board that only Sup's admins can post to. This is version " + Version + ", early software that changes often.",
          "By creating an account you agree to these Terms. If you do not agree, do not use Sup."
        ]
      },
      {
        Title: "Your Account",
        Body: [
          "You sign in with an email address and a password. You are responsible for what happens on your account, so keep your password to yourself. You must be at least 13 years old, or older if the law where you live says so.",
          "Your handle is 3 to 20 letters, numbers or underscores and is yours alone. Do not pretend to be someone else, and do not create accounts to dodge a ban."
        ]
      },
      {
        Title: "Your Content",
        Body: [
          "What you write and upload is yours. By posting it you let Sup store it, show it, and deliver it to the people you sent it to, and nothing more. Messages can be up to " + Limits.Text + " characters, posts and threads much longer, and files up to " + Size(Limits.File) + " each, with at most " + Limits.Files + " files on one message.",
          "You are responsible for what you post. Only post what you have the right to share."
        ]
      },
      {
        Title: "Be Decent",
        Body: [
          "Do not use Sup for anything illegal, for harassment or threats, for sharing other people's private information, for spam, or for anything that sexualizes minors. That last one is an instant, permanent ban and we will report it.",
          "Do not try to break Sup, get around its limits or permissions, overload it, or use it to spread malware. Do not scrape other people's content in bulk.",
          "The \"I'm Not A Furry\" half of that checkbox is a joke with no legal effect, and you are welcome here either way. The \"Agree To TOS\" half is the serious part."
        ]
      },
      {
        Title: "Privacy And Your Data",
        Body: [
          "Sup stores what it needs to work: your email address, handle, name, bio and picture, your messages, posts, comments, reactions and files, who is in which chats and Servers, who you have blocked, which version of these Terms you agreed to and when, and when things happened. It is stored with Google's cloud. Sup does not run ads, does not sell your data, and does not track you with analytics.",
          "Sup is not end-to-end encrypted. People in a chat can read it, and so can whoever runs Sup and the company that hosts it. Do not send anything you could not stand to have read, like passwords or card numbers."
        ]
      },
      {
        Title: "Deleting Things",
        Body: [
          "When you delete a message, post, comment, article or thread, its content is cleared from the message itself and a \"deleted\" placeholder stays so conversations still make sense. Anything other people already saw, copied or quoted is theirs. Hosting and backups may keep data for a short while after you delete it."
        ]
      },
      {
        Title: "Servers And Moderation",
        Body: [
          "Owners, admins and mods of a Server can remove messages, kick and ban people, and manage channels in that Server. Sup's admins run the Board and the Forums and can remove content or accounts that break these Terms. Moderation is done by people and can be wrong.",
          "You can block anyone, which stops them from messaging you directly."
        ]
      },
      {
        Title: "Updates And Moves",
        Body: [
          "Sup updates itself each time it opens, so features and these Terms can change without you doing anything. Sup may also move to a different host at any time. When that happens, accounts and data may not carry over, and you may have to sign up again. Do not treat Sup as the only copy of anything you care about."
        ]
      },
      {
        Title: "No Promises",
        Body: [
          "Sup is provided as it is, with no guarantee that it will always work, be secure, or keep your data. To the fullest extent the law allows, Chalant is not liable for lost data or for anything that happens because you used Sup.",
          "You can stop using Sup at any time. We can suspend or remove accounts that break these Terms."
        ]
      },
      {
        Title: "Changes To These Terms",
        Body: [
          "New versions of these Terms ship with new versions of Sup. Using Sup after an update means you accept the new Terms."
        ]
      }
    ];
  };

  return { Sections: Sections, Size: Size };
})();

if (typeof module !== "undefined") module.exports = Terms;
