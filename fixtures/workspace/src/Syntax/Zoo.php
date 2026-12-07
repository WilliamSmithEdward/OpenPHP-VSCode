<?php

declare(strict_types=1);

namespace App\Syntax;

use App\Model\User;
use App\Model\{Role, Status as UserStatus};
use function strlen, count;
use const PHP_EOL;

/**
 * Every construct the parser has to accept without an error. The tests parse
 * this file and expect a clean result, so add a line here for any syntax that
 * was once reported wrongly.
 */
#[\Attribute(\Attribute::TARGET_CLASS | \Attribute::TARGET_METHOD)]
final class Marker
{
    public function __construct(public readonly string $label = 'x', private ?int $weight = null)
    {
    }
}

interface Shape extends \Countable, \Stringable
{
    public const int SIDES = 0;

    public function area(): float;
}

trait Describes
{
    protected static int $instances = 0;

    abstract public function name(): string;

    public function describe(): string
    {
        return sprintf('%s (%d)', $this->name(), static::$instances);
    }
}

enum Suit: string implements \JsonSerializable
{
    case Hearts = 'H';
    case Spades = 'S';

    const Wild = self::Spades;

    public static function fromChar(string $char): self
    {
        return self::from($char);
    }

    public function color(): string
    {
        return match ($this) {
            self::Hearts => 'Red',
            self::Spades, self::Wild => 'Black',
            default => throw new \LogicException('unreachable'),
        };
    }

    public function jsonSerialize(): mixed
    {
        return $this->value;
    }
}

abstract class Polygon implements Shape
{
    use Describes, \App\Syntax\Counts {
        Describes::describe as protected baseDescribe;
    }

    public const SIDES = 3, EDGES = self::SIDES;
    final protected const string KIND = 'polygon';

    public static ?Polygon $last = null;
    private array $points = [], $cache = [];
    public private(set) string $title = '';
    public string $slug {
        get => strtolower($this->title);
        set(string $value) {
            $this->title = ucfirst($value);
        }
    }

    public function __construct(
        protected readonly int|float $width,
        protected readonly int|float $height = 1.5e3,
        string ...$tags,
    ) {
        self::$last = $this;
        static::$instances++;
        $this->points = [...$tags, 'k' => 0x1F, 0b101 => 0o17, 1_000 => .5];
    }

    abstract public function area(): float;

    public function &reference(array &$items, callable|\Closure|null $fn = null): array
    {
        return $items;
    }

    public function count(): int
    {
        return \count($this->points);
    }

    public function __toString(): string
    {
        $name = $this->name();
        $heredoc = <<<TXT
            Shape $name has {$this->count()} points and {$this->points['k']} keys.
            Width: {$this->width} \$escaped
            TXT;
        $nowdoc = <<<'RAW'
            Not $interpolated {$here}
            RAW;
        return "$heredoc\n$nowdoc" . 'single \'quoted\'' . `echo shell`;
    }
}

trait Counts
{
}

function &helper(int $a, ?User $user = null, string|int ...$rest): ?string
{
    static $calls = 0, $seen = [];
    global $config;
    $calls++;
    $b = $a ?? 0;
    $b ??= 1;
    $c = $a ?: $b;
    $d = $a <=> $b;
    $e = $a ** 2 ** 3;
    $f = -$a ** 2 + +$b - ~$c;
    $g = !$user instanceof User && $a instanceof \Countable;
    $h = (int) '5' + (float) $a . (string) $b;
    $i = $a & $b | $c ^ $d << 2 >> 1;
    $j = $a and $b or $c xor $d;
    $k = $user?->getName() ?? $user?->name;
    $l = [$a, $b] = [$b, $a];
    ['x' => $x, 'y' => [$y1, $y2]] = ['x' => 1, 'y' => [2, 3]];
    list($m, , $n) = [1, 2, 3];
    $o = clone $user;
    $p = new class($a) extends \ArrayObject implements \Countable {
        public function __construct(public int $n)
        {
            parent::__construct([]);
        }
    };
    $q = fn(int $v): int => $v * $a;
    $r = static function (int $v) use ($a, &$b): int {
        return $v + $a + $b;
    };
    $s = strlen(...);
    $t = $user::class . User::class . $user::ADMIN;
    $u = $q(1) + $r(2) + (function () { return 3; })();
    $v = "plain {$a} and ${b} and $rest[0] and $user->name";
    $w = $$x . ${'dyn' . $a} . $user->{'na' . 'me'} . $user::{'ADMIN'};
    $z = match (true) {
        $a > 1, $a < -1 => 'big',
        default => 'small',
    };
    $named = helper(a: 1, user: null);
    $piped = isset($a, $b) && !empty($c) ? print 'yes' : exit(1);
    @unlink(__DIR__ . '/' . __FILE__);
    $gen = (function () {
        $received = yield;
        yield 1;
        yield 'k' => 2;
        yield from [3, 4];
        return $received;
    })();

    if ($a) {
        echo 'a', 'b';
    } elseif ($b) {
        echo 'c';
    } else if ($c) {
        print 'd';
    } else {
        unset($a, $b);
    }

    for ($i = 0, $j = 10; $i < $j; $i++, --$j) {
        if ($i % 2) continue;
        if ($i > 8) break 1;
    }
    for (;;) {
        break;
    }
    foreach ($rest as $key => &$value) {
        $value .= $key;
    }
    foreach ([[1, 2]] as [$first, $second]);
    while (false) {
    }
    do {
        $a--;
    } while ($a > 0);

    switch ($a) {
        case 1:
        case 2;
            break;
        default:
            goto done;
    }

    try {
        throw new \RuntimeException('x', previous: null);
    } catch (\InvalidArgumentException | \LengthException $error) {
        return $error->getMessage();
    } catch (\Throwable) {
        return null;
    } finally {
        $seen[] = $a;
    }

    done:
    $include = include __DIR__ . '/other.php';
    require_once 'file.php';
    return $a > 0 ? 'positive' : ($a < 0 ? 'negative' : null);
}

if (!function_exists('App\Syntax\polyfill')) {
    function polyfill(): void
    {
    }
}

const TOP = 1, OTHER = TOP + 1;
define('LEGACY', true);

#[\Deprecated]
const ATTRIBUTED = 1;

function php85(object $o, string $member): array
{
    (void) strlen('x');
    $copy = clone($o, ['id' => 2]);
    $cloner = clone(...);
    $plainClone = clone ($o)->inner;
    $static = Role::${$member} ?? Role::$$member;
    $dynamic = $o->$$member . $o->${'a' . $member};
    $binary = b"bytes" . b'raw' . "$member${"x$member"}";
    $doc = <<<EOT
      {$o->name} EOT is not the end
      ${
      EOT
      }
      EOT;
    $gen = function () {
        $x = yield * -1;
        $y = yield -1;
    };
    return [$copy, $cloner, $plainClone, $static, $dynamic, $binary, $doc, $gen];
}

$plain = TOP . PHP_EOL . namespace\helper(1) . \strlen('x') . UserStatus::Active->name . Role::class;
?>
<html>
<?php if ($plain): ?>
  <p><?= $plain ?></p>
<?php elseif (count([])): ?>
  <p>none</p>
<?php else: ?>
  <?php foreach ([1, 2] as $n): ?><?= $n, PHP_EOL ?><?php endforeach; ?>
  <?php while (false): endwhile; for (;;): break; endfor; switch (1): case 1: break; endswitch; ?>
<?php endif ?>
<?php while (true) { break ?><?php } ?>
</html>
<?php return ?>
