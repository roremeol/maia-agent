const { exec } = require("node:child_process");

function checkDatabase() {
  exec("docker exec postgres-dev pg_isready --host localhost", handleReturn);

  function handleReturn(error, stdout) {
    if (stdout.search("accepting connections") === -1) {
      process.stdout.write(".");
      return checkDatabase();
    }

    console.log("\n🟢 Database está pronto e aceitando conexões.\n");
  }
}

process.stdout.write("\n\n🔴 Aguardando o database aceitar conexões");
checkDatabase();
