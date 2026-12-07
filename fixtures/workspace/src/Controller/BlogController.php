<?php

namespace App\Controller;

use Symfony\Component\Routing\Attribute\Route;

/** A Symfony controller: its routes are named under the class's prefix. Nothing loads this file. */
#[Route('/blog', name: 'blog_')]
class BlogController
{
    #[Route('/{slug}', name: 'show')]
    public function show(string $slug): string
    {
        return $this->generateUrl('blog_list');
    }

    #[Route('/', name: 'list')]
    public function list(): string
    {
        return $this->generateUrl('blog_show') . $this->generateUrl('');
    }
}
